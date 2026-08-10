//go:build deepseek
// +build deepseek

package main

import (
	"bufio"
	"bytes"
	"compress/flate"
	"compress/gzip"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"time"

	"github.com/andybalholm/brotli"
	"github.com/joho/godotenv"
	"golang.org/x/net/http2"
)

const (
	deepseekEndpoint           = "https://api.deepseek.com"
	deepseekBetaEndpoint       = "https://api.deepseek.com/beta"
	deepseekAnthropicEndpoint  = "https://api.deepseek.com/anthropic"
	deepseekChatModel          = "deepseek-v4-flash"
	deepseekProModel           = "deepseek-v4-pro"
	openRouterEndpoint         = "https://openrouter.ai/api/v1"
	defaultVisionModel         = "google/gemma-4-26b-a4b-it:free"
)

var deepseekAPIKey string
var startTime time.Time
var proxyServer *http.Server

// Config holds the default configuration loaded from env / CLI args.
type Config struct {
	endpoint string
	model    string
}

var activeConfig Config
var thinkingDefault bool
var reasoningEffortDefault string
var anthropicEnabled bool
var openRouterAPIKey string
var visionModel string

func init() {
	startTime = time.Now()

	if err := godotenv.Load(); err != nil {
		log.Printf("Warning: .env file not found or error loading it: %v", err)
	}

	deepseekAPIKey = os.Getenv("DEEPSEEK_API_KEY")
	if deepseekAPIKey == "" {
		log.Fatal("DEEPSEEK_API_KEY environment variable is required")
	}

	thinkingDefault = os.Getenv("DEEPSEEK_THINKING_ENABLED") == "true" || os.Getenv("DEEPSEEK_THINKING_ENABLED") == "1"
	reasoningEffortDefault = os.Getenv("DEEPSEEK_REASONING_EFFORT")
	if reasoningEffortDefault == "" {
		reasoningEffortDefault = "high"
	}

	anthropicEnabled = os.Getenv("DEEPSEEK_ANTHROPIC_ENABLED") == "true" || os.Getenv("DEEPSEEK_ANTHROPIC_ENABLED") == "1"

	openRouterAPIKey = os.Getenv("OPENROUTER_API_KEY")
	visionModel = os.Getenv("VISION_MODEL")
	if visionModel == "" {
		visionModel = defaultVisionModel
	}

	modelFlag := "chat"
	for i, arg := range os.Args {
		if arg == "-model" && i+1 < len(os.Args) {
			modelFlag = os.Args[i+1]
		}
	}

	switch modelFlag {
	case "pro", "deepseek-v4-pro":
		activeConfig = Config{endpoint: deepseekEndpoint, model: deepseekProModel}
	case "chat", "deepseek-v4-flash", "flash":
		activeConfig = Config{endpoint: deepseekEndpoint, model: deepseekChatModel}
	default:
		log.Printf("Invalid model flag %q; using default chat model.", modelFlag)
		activeConfig = Config{endpoint: deepseekEndpoint, model: deepseekChatModel}
	}

	log.Printf("Proxy ready – default model: %s, thinking: %v, effort: %s",
		activeConfig.model, thinkingDefault, reasoningEffortDefault)
}

// mapModel applies Cursor-compatible model mapping. Unknown models pass through unchanged.
// Cursor BYOK often rejects deepseek-* IDs client-side ("Model name is not valid") before
// the request reaches this proxy. Catalog aliases (gpt-4o, o3) can also be hijacked by
// Cursor Agent to first-party models (e.g. Grok) — prefer neutral IDs: ds-flash / ds-pro.
func mapModel(requestedModel string) string {
	switch requestedModel {
	case deepseekProModel, "ds-pro", "cds-pro", "o3", "o1", "o1-preview", "o1-mini":
		return deepseekProModel
	case deepseekChatModel, "ds-flash", "cds-flash", "deepseek-chat", "gpt-4o", "gpt4o", "gpt-4.1", "gpt-4.1-mini", "coder", "":
		return deepseekChatModel
	default:
		// Passthrough: unknown models are trusted and forwarded as-is.
		return requestedModel
	}
}

// mapAnthropicModel applies the official DeepSeek Anthropic model mapping.
func mapAnthropicModel(requestedModel string) string {
	if strings.HasPrefix(requestedModel, "claude-opus") {
		log.Printf("Anthropic mapping: %s → %s", requestedModel, deepseekProModel)
		return deepseekProModel
	}
	if strings.HasPrefix(requestedModel, "claude-sonnet") || strings.HasPrefix(requestedModel, "claude-haiku") {
		log.Printf("Anthropic mapping: %s → %s", requestedModel, deepseekChatModel)
		return deepseekChatModel
	}
	// Passthrough for direct DeepSeek model names
	return requestedModel
}

// hasImageContent reports whether any message carries multimodal content
// (image_url parts). When present, the request is routed to the vision
// provider (OpenRouter) instead of DeepSeek, which is text-only.
func hasImageContent(msgs []interface{}) bool {
	for _, msgIf := range msgs {
		msg, ok := msgIf.(map[string]interface{})
		if !ok {
			continue
		}
		content, ok := msg["content"].([]interface{})
		if !ok {
			continue
		}
		for _, part := range content {
			pm, ok := part.(map[string]interface{})
			if !ok {
				continue
			}
			if t, _ := pm["type"].(string); t == "image_url" {
				return true
			}
		}
	}
	return false
}

func main() {
	log.SetFlags(log.Ldate | log.Ltime | log.Lmicroseconds | log.Lshortfile)

	proxyServer = &http.Server{
		Addr:    ":9000",
		Handler: http.HandlerFunc(proxyHandler),
	}
	http2.ConfigureServer(proxyServer, &http2.Server{})

	log.Printf("Listening on %s", proxyServer.Addr)
	if err := proxyServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("Server failed: %v", err)
	}
}

// ─── Routing ────────────────────────────────────────────────────────────────

func proxyHandler(w http.ResponseWriter, r *http.Request) {
	log.Printf("%s %s", r.Method, r.URL.Path)

	if r.Method == "OPTIONS" {
		enableCors(w)
		return
	}
	enableCors(w)

	// ── Management dashboard ──────────────────────────────────────────────────
	switch r.URL.Path {
	case "/":
		serveDashboard(w, r)
		return
	case "/api/status":
		handleStatusAPI(w, r)
		return
	case "/api/shutdown":
		handleShutdown(w, r)
		return
	case "/api/start-tunnel":
		handleStartTunnel(w, r)
		return
	}

	// ── API key validation ────────────────────────────────────────────────────
	path := r.URL.Path

	// Anthropic paths accept x-api-key header (used by Anthropic SDK)
	if strings.HasPrefix(path, "/anthropic/") {
		key := r.Header.Get("x-api-key")
		if key == "" {
			authHeader := r.Header.Get("Authorization")
			if strings.HasPrefix(authHeader, "Bearer ") {
				key = strings.TrimPrefix(authHeader, "Bearer ")
			}
		}
		if key != deepseekAPIKey {
			http.Error(w, `{"type":"error","error":{"type":"authentication_error","message":"Invalid API key"}}`, http.StatusUnauthorized)
			return
		}
	} else {
		authHeader := r.Header.Get("Authorization")
		if !strings.HasPrefix(authHeader, "Bearer ") {
			http.Error(w, `{"error":"Missing or invalid Authorization header"}`, http.StatusUnauthorized)
			return
		}
		userKey := strings.TrimPrefix(authHeader, "Bearer ")
		if userKey != deepseekAPIKey {
			http.Error(w, `{"error":"Invalid API key"}`, http.StatusUnauthorized)
			return
		}
	}

	// ── Route by path ─────────────────────────────────────────────────────────

	// Anthropic API endpoints (before normalization)
	switch path {
	case "/anthropic/v1/messages":
		handleAnthropicMessages(w, r)
		return
	case "/anthropic/v1/messages/count_tokens":
		handleAnthropicCountTokens(w, r)
		return
	}

	// /v1/models – proxy to DeepSeek /models
	if path == "/v1/models" || path == "/models" {
		handleModelsRequest(w, r)
		return
	}

	// Normalise path: strip /v1/ prefix for routing
	route := path
	if strings.HasPrefix(route, "/v1/") {
		route = route[3:] // "/v1/chat/completions" → "/chat/completions"
	}

	// Determine target URL based on path
	var target string
	switch route {
	case "/chat/completions":
		target = activeConfig.endpoint + route
	case "/beta/chat/completions":
		// Chat Prefix Completion (Beta)
		target = deepseekBetaEndpoint + "/chat/completions"
	case "/beta/completions":
		// FIM Completion (Beta)
		target = deepseekBetaEndpoint + "/completions"
	case "/completions":
		// Prompt completions → route to beta (common for FIM clients)
		target = deepseekBetaEndpoint + route
	default:
		// Generic passthrough – forwards any unknown path verbatim.
		// This makes the proxy future-proof for new DeepSeek endpoints.
		log.Printf("Unknown path %q – proxying to default endpoint", path)
		target = activeConfig.endpoint + route
	}

	handlePassthrough(w, r, target)
}

// ─── Core passthrough ───────────────────────────────────────────────────────

// handlePassthrough reads the request body as a generic map, applies only the
// transformations that DeepSeek needs (model mapping, message role conversion,
// content flattening, default thinking), then forwards to the target URL and
// returns the response with only the "model" field rewritten.
func handlePassthrough(w http.ResponseWriter, r *http.Request, targetURL string) {
	log.Printf("→ %s", targetURL)

	body, err := io.ReadAll(r.Body)
	r.Body.Close()
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"reading body: %s"}`, err), http.StatusBadRequest)
		return
	}

	// Parse as generic map so we never lose fields.
	var reqMap map[string]interface{}
	if err := json.Unmarshal(body, &reqMap); err != nil {
		// If it's not JSON, forward raw (e.g. for non-JSON endpoints)
		proxyRaw(w, r, targetURL, body)
		return
	}

	originalModel := ""
	if m, ok := reqMap["model"].(string); ok {
		originalModel = m
		mapped := mapModel(m)
		if mapped != m {
			log.Printf("Model mapped: %s → %s", m, mapped)
			reqMap["model"] = mapped
		}
	} else {
		reqMap["model"] = activeConfig.model
		originalModel = activeConfig.model
	}

	// ── Vision detection ──────────────────────────────────────────────────────
	// DeepSeek is not multimodal. A request carrying image_url content is
	// routed to OpenRouter with a vision model, transparent to the client.
	useVision := false
	if msgsRaw, ok := reqMap["messages"].([]interface{}); ok {
		useVision = hasImageContent(msgsRaw)
	}

	// ── Message transformations ───────────────────────────────────────────────
	if msgsRaw, ok := reqMap["messages"].([]interface{}); ok {
		for _, msgIf := range msgsRaw {
			msg, ok2 := msgIf.(map[string]interface{})
			if !ok2 {
				continue
			}

			// role: "function" → "tool" (DeepSeek uses OpenAI-compatible tool format)
			if role, _ := msg["role"].(string); role == "function" {
				msg["role"] = "tool"
			}

			// When routing to the vision provider, keep multimodal content
			// arrays intact so image_url parts reach OpenRouter.
			if useVision {
				continue
			}

			// Flatten multimodal content arrays to plain text
			if content, has := msg["content"]; has {
				switch arr := content.(type) {
				case []interface{}:
					var texts []string
					for _, part := range arr {
						if pm, ok3 := part.(map[string]interface{}); ok3 {
							if pm["type"] == "text" {
								if txt, ok4 := pm["text"].(string); ok4 {
									texts = append(texts, txt)
								}
							}
						}
					}
					msg["content"] = strings.Join(texts, "\n")
				}
			}
		}
		reqMap["messages"] = msgsRaw
	}

	// ── Thinking mode: respect client preference, fall back to global default ──
	hasExplicitThinking := false
	if _, ok := reqMap["thinking"]; ok {
		hasExplicitThinking = true
	}
	if _, ok := reqMap["reasoning_effort"]; ok {
		hasExplicitThinking = true
	}

	if !useVision && !hasExplicitThinking && thinkingDefault {
		reqMap["thinking"] = map[string]interface{}{"type": "enabled"}
		if _, has := reqMap["reasoning_effort"]; !has {
			reqMap["reasoning_effort"] = reasoningEffortDefault
		}
		log.Printf("Applied default thinking mode (effort: %s)", reasoningEffortDefault)
	}

	// ── Vision routing: swap model and target for multimodal requests ──────────
	if useVision {
		if openRouterAPIKey == "" {
			http.Error(w, `{"error":"OPENROUTER_API_KEY no configurada en .env (necesaria para vision)"}`, http.StatusInternalServerError)
			return
		}
		log.Printf("Vision detected — routing to OpenRouter model %s", visionModel)
		reqMap["model"] = visionModel
		delete(reqMap, "thinking")
		delete(reqMap, "reasoning_effort")
		targetURL = openRouterEndpoint + "/chat/completions"
	}

	// Save original model name for response rewriting
	r.Header.Set("X-Original-Model", originalModel)

	// Re-marshal
	modifiedBody, err := json.Marshal(reqMap)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"marshal: %s"}`, err), http.StatusInternalServerError)
		return
	}

	log.Printf("Body → %s", truncateBytes(modifiedBody, 400))

	// Forward to DeepSeek
	proxyReq, err := http.NewRequest(r.Method, targetURL, bytes.NewReader(modifiedBody))
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"%s"}`, err), http.StatusInternalServerError)
		return
	}
	copyHeaders(proxyReq.Header, r.Header)
	if useVision {
		proxyReq.Header.Set("Authorization", "Bearer "+openRouterAPIKey)
		proxyReq.Header.Set("HTTP-Referer", "https://github.com/danilofalcao/cursor-deepseek")
		proxyReq.Header.Set("X-Title", "Cursor DeepSeek")
	} else {
		proxyReq.Header.Set("Authorization", "Bearer "+deepseekAPIKey)
	}
	proxyReq.Header.Set("Content-Type", "application/json")

	client := &http.Client{
		Transport: &http2.Transport{AllowHTTP: true, DialTLS: nil},
		Timeout:   10 * time.Minute,
	}
	resp, err := client.Do(proxyReq)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"%s"}`, err), http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	log.Printf("← %d from %s", resp.StatusCode, targetURL)

	// Error responses → forward verbatim
	if resp.StatusCode >= 400 {
		errBody, _ := io.ReadAll(resp.Body)
		for k, v := range resp.Header {
			w.Header()[k] = v
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(resp.StatusCode)
		w.Write(errBody)
		return
	}

	// Detect streaming from the request
	isStream := false
	if s, ok := reqMap["stream"].(bool); ok && s {
		isStream = true
	}

	origModel := r.Header.Get("X-Original-Model")
	if origModel == "" {
		origModel = activeConfig.model
	}

	if isStream {
		handleStreamPassthrough(w, resp, origModel)
	} else {
		handleRegularPassthrough(w, resp, origModel)
	}
}

// proxyRaw forwards a non-JSON request verbatim.
func proxyRaw(w http.ResponseWriter, r *http.Request, targetURL string, body []byte) {
	proxyReq, err := http.NewRequest(r.Method, targetURL, bytes.NewReader(body))
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	copyHeaders(proxyReq.Header, r.Header)
	proxyReq.Header.Set("Authorization", "Bearer "+deepseekAPIKey)

	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Do(proxyReq)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	for k, v := range resp.Header {
		w.Header()[k] = v
	}
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, resp.Body)
}

// ── Streaming passthrough ───────────────────────────────────────────────────

func handleStreamPassthrough(w http.ResponseWriter, resp *http.Response, originalModel string) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.WriteHeader(resp.StatusCode)

	reader := bufio.NewReader(resp.Body)
	flusher, _ := w.(http.Flusher)

	for {
		line, err := reader.ReadBytes('\n')
		if err != nil {
			if err == io.EOF {
				break
			}
			return
		}

		lineStr := string(line)

		if strings.TrimSpace(lineStr) == "" {
			w.Write(line)
			if flusher != nil {
				flusher.Flush()
			}
			continue
		}

		if strings.HasPrefix(lineStr, "data: ") {
			data := strings.TrimPrefix(lineStr, "data: ")
			data = strings.TrimSpace(data)

			if data == "[DONE]" {
				w.Write([]byte("data: [DONE]\n\n"))
				if flusher != nil {
					flusher.Flush()
				}
				break
			}

			var chunk map[string]interface{}
			if err := json.Unmarshal([]byte(data), &chunk); err == nil {
				chunk["model"] = originalModel
				if md, err := json.Marshal(chunk); err == nil {
					w.Write([]byte("data: "))
					w.Write(md)
					w.Write([]byte("\n\n"))
				} else {
					w.Write(line)
				}
			} else {
				w.Write(line)
			}
		} else {
			w.Write(line)
		}

		if flusher != nil {
			flusher.Flush()
		}
	}
}

// ── Regular (non-streaming) passthrough ─────────────────────────────────────

func handleRegularPassthrough(w http.ResponseWriter, resp *http.Response, originalModel string) {
	body, err := readResponse(resp)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"error":"%s"}`, err), http.StatusInternalServerError)
		return
	}

	var respMap map[string]interface{}
	if err := json.Unmarshal(body, &respMap); err != nil {
		// Non-JSON response → forward as-is
		w.Header().Set("Content-Type", resp.Header.Get("Content-Type"))
		w.WriteHeader(resp.StatusCode)
		w.Write(body)
		return
	}

	respMap["model"] = originalModel

	modified, err := json.Marshal(respMap)
	if err != nil {
		w.Header().Set("Content-Type", resp.Header.Get("Content-Type"))
		w.WriteHeader(resp.StatusCode)
		w.Write(body)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	w.Write(modified)
}

// ── Models endpoint (proxied) ───────────────────────────────────────────────

func handleModelsRequest(w http.ResponseWriter, r *http.Request) {
	proxyReq, err := http.NewRequest("GET", deepseekEndpoint+"/models", nil)
	if err != nil {
		serveStaticModels(w)
		return
	}
	proxyReq.Header.Set("Authorization", "Bearer "+deepseekAPIKey)
	proxyReq.Header.Set("Accept", "application/json")

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(proxyReq)
	if err != nil {
		serveStaticModels(w)
		return
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		serveStaticModels(w)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	w.Write(body)
}

func serveStaticModels(w http.ResponseWriter) {
	// Fallback list when DeepSeek API is unreachable
	resp := map[string]interface{}{
		"object": "list",
		"data": []map[string]interface{}{
			{"id": deepseekChatModel, "object": "model", "created": time.Now().Unix(), "owned_by": "deepseek"},
			{"id": deepseekProModel, "object": "model", "created": time.Now().Unix(), "owned_by": "deepseek"},
		},
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

// ─── Anthropic API Handlers ──────────────────────────────────────────────────

// handleAnthropicMessages proxies Anthropic Messages API requests to DeepSeek.
func handleAnthropicMessages(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	r.Body.Close()
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"type":"error","error":{"type":"invalid_request_error","message":"%s"}}`, err), http.StatusBadRequest)
		return
	}

	var reqMap map[string]interface{}
	if err := json.Unmarshal(body, &reqMap); err != nil {
		http.Error(w, `{"type":"error","error":{"type":"invalid_request_error","message":"Invalid JSON"}}`, http.StatusBadRequest)
		return
	}

	originalModel := ""
	if m, ok := reqMap["model"].(string); ok {
		originalModel = m
		mapped := mapAnthropicModel(m)
		reqMap["model"] = mapped
	} else {
		reqMap["model"] = activeConfig.model
		originalModel = activeConfig.model
	}

	isStream := false
	if s, ok := reqMap["stream"].(bool); ok && s {
		isStream = true
	}

	log.Printf("Anthropic → model: %s, stream: %v", reqMap["model"], isStream)

	modifiedBody, err := json.Marshal(reqMap)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"type":"error","error":{"type":"invalid_request_error","message":"Marshal error"}}`), http.StatusBadRequest)
		return
	}

	targetURL := deepseekAnthropicEndpoint + "/v1/messages"
	proxyReq, err := http.NewRequest("POST", targetURL, bytes.NewReader(modifiedBody))
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"type":"error","error":{"type":"api_error","message":"%s"}}`, err), http.StatusInternalServerError)
		return
	}
	copyHeaders(proxyReq.Header, r.Header)
	proxyReq.Header.Set("x-api-key", deepseekAPIKey)
	proxyReq.Header.Set("Content-Type", "application/json")
	proxyReq.Header.Del("Authorization")

	client := &http.Client{
		Transport: &http2.Transport{AllowHTTP: true, DialTLS: nil},
		Timeout:   10 * time.Minute,
	}
	resp, err := client.Do(proxyReq)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"type":"error","error":{"type":"api_error","message":"%s"}}`, err), http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	log.Printf("← Anthropic %d from %s", resp.StatusCode, targetURL)

	if resp.StatusCode >= 400 {
		errBody, _ := io.ReadAll(resp.Body)
		for k, v := range resp.Header {
			w.Header()[k] = v
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(resp.StatusCode)
		w.Write(errBody)
		return
	}

	if isStream {
		handleAnthropicStreamPassthrough(w, resp, originalModel)
	} else {
		handleAnthropicRegularPassthrough(w, resp, originalModel)
	}
}

// handleAnthropicCountTokens proxies the Anthropic count_tokens endpoint.
func handleAnthropicCountTokens(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	r.Body.Close()
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"type":"error","error":{"type":"invalid_request_error","message":"%s"}}`, err), http.StatusBadRequest)
		return
	}

	var reqMap map[string]interface{}
	if err := json.Unmarshal(body, &reqMap); err != nil {
		http.Error(w, `{"type":"error","error":{"type":"invalid_request_error","message":"Invalid JSON"}}`, http.StatusBadRequest)
		return
	}

	if m, ok := reqMap["model"].(string); ok {
		mapped := mapAnthropicModel(m)
		if mapped != m {
			log.Printf("Anthropic count_tokens model mapped: %s → %s", m, mapped)
		}
		reqMap["model"] = mapped
	}

	modifiedBody, err := json.Marshal(reqMap)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"type":"error","error":{"type":"internal_error","message":"Marshal error"}}`), http.StatusInternalServerError)
		return
	}

	targetURL := deepseekAnthropicEndpoint + "/v1/messages/count_tokens"
	proxyReq, err := http.NewRequest("POST", targetURL, bytes.NewReader(modifiedBody))
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"type":"error","error":{"type":"api_error","message":"%s"}}`, err), http.StatusInternalServerError)
		return
	}
	copyHeaders(proxyReq.Header, r.Header)
	proxyReq.Header.Set("x-api-key", deepseekAPIKey)
	proxyReq.Header.Set("Content-Type", "application/json")
	proxyReq.Header.Del("Authorization")

	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Do(proxyReq)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"type":"error","error":{"type":"api_error","message":"%s"}}`, err), http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)
	for k, v := range resp.Header {
		w.Header()[k] = v
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	w.Write(respBody)
}

// handleAnthropicStreamPassthrough streams Anthropic SSE events, rewriting the model field.
func handleAnthropicStreamPassthrough(w http.ResponseWriter, resp *http.Response, originalModel string) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.WriteHeader(resp.StatusCode)

	reader := bufio.NewReader(resp.Body)
	flusher, _ := w.(http.Flusher)

	var currentEvent string

	for {
		line, err := reader.ReadBytes('\n')
		if err != nil {
			if err == io.EOF {
				break
			}
			return
		}

		lineStr := string(line)

		if strings.HasPrefix(lineStr, "event: ") {
			currentEvent = strings.TrimSpace(strings.TrimPrefix(lineStr, "event: "))
			w.Write(line)
			continue
		}

		if strings.HasPrefix(lineStr, "data: ") {
			data := strings.TrimSpace(strings.TrimPrefix(lineStr, "data: "))

			var chunk map[string]interface{}
			if err := json.Unmarshal([]byte(data), &chunk); err == nil {
				needsRewrite := false

				if currentEvent == "message_start" {
					if msg, ok := chunk["message"].(map[string]interface{}); ok {
						msg["model"] = originalModel
						needsRewrite = true
					}
				} else if currentEvent == "message_delta" {
					if _, ok := chunk["model"]; ok {
						chunk["model"] = originalModel
						needsRewrite = true
					}
				}

				if needsRewrite {
					if rewritten, err := json.Marshal(chunk); err == nil {
						w.Write([]byte("data: "))
						w.Write(rewritten)
						w.Write([]byte("\n"))
					} else {
						w.Write(line)
					}
				} else {
					w.Write(line)
				}
			} else {
				w.Write(line)
			}
		} else if strings.TrimSpace(lineStr) == "" {
			currentEvent = ""
			w.Write(line)
		} else {
			w.Write(line)
		}

		if flusher != nil {
			flusher.Flush()
		}
	}
}

// handleAnthropicRegularPassthrough forwards a non-streaming Anthropic response, rewriting the model field.
func handleAnthropicRegularPassthrough(w http.ResponseWriter, resp *http.Response, originalModel string) {
	body, err := readResponse(resp)
	if err != nil {
		http.Error(w, fmt.Sprintf(`{"type":"error","error":{"type":"api_error","message":"%s"}}`, err), http.StatusInternalServerError)
		return
	}

	var respMap map[string]interface{}
	if err := json.Unmarshal(body, &respMap); err != nil {
		w.Header().Set("Content-Type", resp.Header.Get("Content-Type"))
		w.WriteHeader(resp.StatusCode)
		w.Write(body)
		return
	}

	respMap["model"] = originalModel

	modified, err := json.Marshal(respMap)
	if err != nil {
		w.Header().Set("Content-Type", resp.Header.Get("Content-Type"))
		w.WriteHeader(resp.StatusCode)
		w.Write(body)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	w.Write(modified)
}

// ── Helpers ─────────────────────────────────────────────────────────────────

func enableCors(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS, DELETE")
	w.Header().Set("Access-Control-Allow-Headers", "Origin, Content-Type, Accept, Authorization")
	w.Header().Set("Access-Control-Expose-Headers", "Content-Length")
	w.Header().Set("Access-Control-Allow-Credentials", "true")
}

func copyHeaders(dst, src http.Header) {
	skip := map[string]bool{
		"Content-Length":    true,
		"Content-Encoding":  true,
		"Transfer-Encoding": true,
		"Connection":        true,
	}
	for k, vv := range src {
		if !skip[k] {
			for _, v := range vv {
				dst.Add(k, v)
			}
		}
	}
}

func readResponse(resp *http.Response) ([]byte, error) {
	var reader io.Reader = resp.Body
	switch resp.Header.Get("Content-Encoding") {
	case "gzip":
		gz, err := gzip.NewReader(resp.Body)
		if err != nil {
			return nil, fmt.Errorf("gzip: %v", err)
		}
		defer gz.Close()
		reader = gz
	case "br":
		reader = brotli.NewReader(resp.Body)
	case "deflate":
		reader = flate.NewReader(resp.Body)
	}
	return io.ReadAll(reader)
}

func truncateBytes(b []byte, n int) string {
	s := string(b)
	if len(s) <= n {
		return s
	}
	return s[:n] + "..."
}

// ─── Dashboard / Status / Shutdown ───────────────────────────────────────────

var dashboardHTML = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DeepSeek Proxy · Estado</title>
<style>
  :root { --bg: #0d1117; --card: #161b22; --border: #30363d; --text: #e6edf3; --muted: #8b949e; --green: #3fb950; --red: #f85149; --yellow: #d29922; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif; background: var(--bg); color: var(--text); display: flex; justify-content: center; padding: 40px 16px; }
  .container { max-width: 600px; width: 100%; }
  h1 { font-size: 22px; margin-bottom: 4px; }
  .subtitle { color: var(--muted); font-size: 13px; margin-bottom: 24px; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 8px; padding: 20px; margin-bottom: 16px; }
  .row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; }
  .row + .row { border-top: 1px solid var(--border); }
  .label { display: flex; align-items: center; gap: 8px; font-size: 14px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
  .dot.green { background: var(--green); box-shadow: 0 0 6px var(--green); }
  .dot.red { background: var(--red); box-shadow: 0 0 6px var(--red); }
  .dot.yellow { background: var(--yellow); box-shadow: 0 0 6px var(--yellow); }
  .value { font-size: 13px; color: var(--muted); font-family: 'SF Mono',Monaco,monospace; }
  .actions { display: flex; gap: 10px; margin-top: 12px; }
  .btn { flex:1; padding: 10px 16px; border: none; border-radius: 6px; font-size: 14px; cursor: pointer; font-weight: 500; text-align: center; transition: opacity .2s; }
  .btn:hover { opacity: .8; }
  .btn-danger { background: var(--red); color: #fff; }
  .btn-primary { background: #238636; color: #fff; }
  .btn-secondary { background: #21262d; color: var(--text); border: 1px solid var(--border); }
  .btn:disabled { opacity: .4; cursor: not-allowed; }
  .inline-code { background: #1f242b; padding: 2px 6px; border-radius: 4px; font-family: 'SF Mono',Monaco,monospace; font-size: 12px; color: var(--text); }
  .toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); background: #21262d; border: 1px solid var(--border); border-radius: 6px; padding: 10px 20px; font-size: 13px; opacity: 0; transition: opacity .3s; pointer-events: none; }
  .toast.show { opacity: 1; }
  .model-badge { display: inline-block; background: #1f6feb22; color: #58a6ff; border: 1px solid #1f6feb44; border-radius: 4px; padding: 2px 8px; font-size: 12px; font-family: 'SF Mono',Monaco,monospace; }
  .endpoint-tag { display: inline-block; background: #3fb95022; color: #3fb950; border: 1px solid #3fb95044; border-radius: 4px; padding: 2px 8px; font-size: 12px; font-family: 'SF Mono',Monaco,monospace; }
  .badge-list { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
</style>
</head>
<body>
<div class="container">
  <h1>🧩 DeepSeek Proxy</h1>
  <p class="subtitle" id="uptime">conectando…</p>

  <div class="card" id="status-card">
    <div class="row"><span class="label"><span class="dot yellow" id="dot-proxy"></span> Proxy</span><span class="value" id="val-proxy">verificando…</span></div>
    <div class="row"><span class="label"><span class="dot yellow" id="dot-tunnel"></span> Túnel (ngrok)</span><span class="value" id="val-tunnel">verificando…</span></div>
    <div class="row"><span class="label"><span class="dot yellow" id="dot-docker"></span> Docker</span><span class="value" id="val-docker">verificando…</span></div>
  </div>

  <div class="card">
    <div class="row"><span class="label">📦 Modelo activo</span><span class="value"><span class="model-badge" id="model-active">—</span></span></div>
    <div class="row"><span class="label">🧠 Thinking por defecto</span><span class="value" id="thinking-status">—</span></div>
    <div class="row"><span class="label">🌐 Anthropic API</span><span class="value" id="anthropic-status">—</span></div>
    <div class="row"><span class="label">🔗 Endpoint</span><span class="value" id="endpoint-display">—</span></div>
  </div>

  <div class="card">
    <div class="label" style="margin-bottom:8px">📡 Endpoints disponibles</div>
    <div class="badge-list">
      <span class="endpoint-tag">POST /v1/chat/completions</span>
      <span class="endpoint-tag">POST /v1/completions</span>
      <span class="endpoint-tag">POST /v1/beta/completions</span>
      <span class="endpoint-tag">POST /v1/beta/chat/completions</span>
      <span class="endpoint-tag">POST /anthropic/v1/messages</span>
      <span class="endpoint-tag">GET /v1/models</span>
    </div>
    <div style="font-size:12px;color:var(--muted);margin-top:8px">
      Usa <span class="inline-code">http://localhost:9000</span> como base URL en cualquier cliente OpenAI-compatible.
    </div>
  </div>

  <div class="actions">
    <button class="btn btn-danger" id="btn-stop" onclick="shutdown()">⏹ Apagar proxy</button>
    <button class="btn btn-primary" id="btn-start-tunnel" onclick="startTunnel()">🌐 Iniciar túnel</button>
    <button class="btn btn-secondary" onclick="refresh()">🔄 Refrescar</button>
  </div>

  <div style="margin-top:20px;font-size:12px;color:var(--muted);text-align:center;">
    Para iniciar todo: <span class="inline-code">./start-proxy.sh</span> + <span class="inline-code">./start-tunnel.sh</span>
  </div>
</div>

<div class="toast" id="toast"></div>

<script>
const API = '';
function showToast(msg, ok=true) {
  const t = document.getElementById('toast');
  t.textContent = (ok ? '✅ ' : '❌ ') + msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3500);
}

function setDot(id, status, text) {
  const dot = document.getElementById('dot-'+id);
  const val = document.getElementById('val-'+id);
  dot.className = 'dot ' + status;
  val.textContent = text;
}

async function refresh() {
  try {
    const r = await fetch(API+'/api/status');
    if (!r.ok) throw new Error('HTTP '+r.status);
    const d = await r.json();
    setDot('proxy', 'green', '🟢 Activo · ' + d.uptime);
    document.getElementById('uptime').textContent = 'Activo desde ' + d.started;
    document.getElementById('model-active').textContent = d.model;
    document.getElementById('thinking-status').textContent = d.thinking ? '✅ Activado ('+d.reasoning_effort+')' : '❌ Desactivado';
    document.getElementById('anthropic-status').textContent = d.anthropic_endpoint ? '✅ Activado (/anthropic/v1/messages)' : '⚠️ Desactivado';
    document.getElementById('endpoint-display').textContent = d.endpoint;
    if (d.tunnel_active) setDot('tunnel', 'green', '🟢 ' + d.tunnel_url);
    else setDot('tunnel', 'red', '🔴 No detectado');
    if (d.docker_active) setDot('docker', 'green', '🟢 ' + d.docker_container);
    else setDot('docker', 'red', '🔴 No detectado');
  } catch(e) {
    setDot('proxy', 'red', '🔴 Error: ' + e.message);
    showToast('Error al obtener estado', false);
  }
}

async function shutdown() {
  if (!confirm('¿Apagar el proxy? Se detendrá el servidor.')) return;
  const btn = document.getElementById('btn-stop');
  btn.disabled = true; btn.textContent = '⏳ Apagando…';
  try {
    const r = await fetch(API+'/api/shutdown', { method:'POST' });
    if (r.ok) showToast('Proxy apagado correctamente');
    else showToast('Error al apagar', false);
  } catch(e) {
    showToast('Servidor desconectado (ya se apagó)', true);
  }
}

async function startTunnel() {
  const btn = document.getElementById('btn-start-tunnel');
  btn.disabled = true; btn.textContent = '⏳ Abriendo…';
  try {
    const r = await fetch(API+'/api/start-tunnel', { method:'POST' });
    const d = await r.json();
    if (d.ok) { showToast('Túnel iniciado: ' + d.url); setTimeout(refresh, 3000); }
    else showToast(d.error || 'Error al iniciar túnel', false);
  } catch(e) { showToast('Error: ' + e.message, false); }
  btn.disabled = false; btn.textContent = '🌐 Iniciar túnel';
}

refresh();
setInterval(refresh, 10000);
</script>
</body>
</html>`

func serveDashboard(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(dashboardHTML))
}

func handleStatusAPI(w http.ResponseWriter, r *http.Request) {
	thinkingEnabled := os.Getenv("DEEPSEEK_THINKING_ENABLED")
	reasoningEffort := os.Getenv("DEEPSEEK_REASONING_EFFORT")
	if reasoningEffort == "" {
		reasoningEffort = "high"
	}

	tunnelActive := false
	tunnelURL := ""
	client := &http.Client{Timeout: 2 * time.Second}

	if resp, err := client.Get("http://127.0.0.1:4040/api/tunnels"); err == nil {
		defer resp.Body.Close()
		var ngrokResp struct {
			Tunnels []struct {
				PublicURL string `json:"public_url"`
			} `json:"tunnels"`
		}
		if json.NewDecoder(resp.Body).Decode(&ngrokResp) == nil && len(ngrokResp.Tunnels) > 0 {
			tunnelActive = true
			tunnelURL = ngrokResp.Tunnels[0].PublicURL
		}
	}
	if !tunnelActive {
		if resp, err := client.Get("http://127.0.0.1:8080/api"); err == nil {
			resp.Body.Close()
			tunnelActive = true
			tunnelURL = "cloudflared (puerto 8080)"
		}
	}
	if !tunnelActive {
		localtunnelURL := os.Getenv("LOCALTUNNEL_URL")
		if localtunnelURL != "" {
			tunnelActive = true
			tunnelURL = localtunnelURL
		}
	}

	dockerActive := false
	dockerContainer := ""
	dockerCheck := exec.Command("docker", "ps", "--filter", "name=cursor-deepseek", "--format", "{{.Names}} {{.Status}}")
	if output, err := dockerCheck.Output(); err == nil {
		containerInfo := strings.TrimSpace(string(output))
		if containerInfo != "" {
			dockerActive = true
			dockerContainer = containerInfo
		}
	}

	status := map[string]interface{}{
		"proxy":              "running",
		"uptime":             time.Since(startTime).Round(time.Second).String(),
		"started":            startTime.Format("2006-01-02 15:04:05"),
		"model":              activeConfig.model,
		"endpoint":           activeConfig.endpoint,
		"thinking":           thinkingEnabled == "true" || thinkingEnabled == "1",
		"reasoning_effort":   reasoningEffort,
		"anthropic_endpoint": anthropicEnabled,
		"tunnel_active":      tunnelActive,
		"tunnel_url":         tunnelURL,
		"docker_active":      dockerActive,
		"docker_container":   dockerContainer,
		"version":            "deepseek-v4",
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(status)
}

func handleShutdown(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		http.Error(w, "Use POST", http.StatusMethodNotAllowed)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"ok":true,"message":"Apagando proxy..."}`))

	go func() {
		log.Printf("Shutdown requested via /api/shutdown")
		if proxyServer != nil {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			proxyServer.Shutdown(ctx)
		}
		time.Sleep(6 * time.Second)
		log.Fatal("Server shutdown complete")
	}()
}

func handleStartTunnel(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		http.Error(w, "Use POST", http.StatusMethodNotAllowed)
		return
	}

	if _, err := os.Stat("./start-tunnel.sh"); os.IsNotExist(err) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"ok":    false,
			"error": "El script start-tunnel.sh no está disponible. Ejecútalo manualmente desde el host.",
		})
		return
	}

	pipe := exec.Command("./start-tunnel.sh")
	if err := pipe.Start(); err != nil {
		log.Printf("Error starting tunnel: %v", err)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"ok":    false,
			"error": fmt.Sprintf("Error al iniciar túnel: %v", err),
		})
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"ok":  true,
		"url": "Túnel iniciado en segundo plano",
	})
}
