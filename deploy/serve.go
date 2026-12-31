// Static classroom site + lightweight cloud leaderboard API.
// Build for Linux: GOOS=linux GOARCH=amd64 go build -o wordtrail serve.go
package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"flag"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

const (
	maxCloudEntries = 200
	maxBodyBytes    = 8 * 1024
)

type RankEntry struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Avatar      string `json:"avatar"`
	UnitLabel   string `json:"unitLabel"`
	FullContext string `json:"fullContext"`
	Difficulty  string `json:"difficulty"`
	Score       int    `json:"score"`
	MaxScore    int    `json:"maxScore"`
	CreatedAt   int64  `json:"createdAt"`
}

type LeaderboardStore struct {
	mu       sync.RWMutex
	filePath string
	entries  []RankEntry
}

func newLeaderboardStore(filePath string) *LeaderboardStore {
	s := &LeaderboardStore{filePath: filePath}
	s.loadOrSeed()
	return s
}

func defaultSeedEntries() []RankEntry {
	now := time.Now().UnixMilli()
	day := int64(24 * time.Hour / time.Millisecond)
	return []RankEntry{
		{
			ID:          "seed-cloud-1",
			Name:        "小满同学",
			Avatar:      "tarot/rainbow-unicorn.svg",
			UnitLabel:   "PEP三上 U1",
			FullContext: "人教 PEP 三年级上册 · Unit 1 Making friends",
			Difficulty:  "challenge",
			Score:       100,
			MaxScore:    100,
			CreatedAt:   now - day*2,
		},
		{
			ID:          "seed-cloud-2",
			Name:        "可乐弟弟",
			Avatar:      "tarot/sun-fox.svg",
			UnitLabel:   "PEP四上 U2",
			FullContext: "人教 PEP 四年级上册 · Unit 2 My schoolbag",
			Difficulty:  "basic",
			Score:       90,
			MaxScore:    90,
			CreatedAt:   now - day,
		},
		{
			ID:          "seed-cloud-3",
			Name:        "糖果妹妹",
			Avatar:      "tarot/berry-hamster.svg",
			UnitLabel:   "三上 U1",
			FullContext: "人教新起点 三年级上册 · Unit 1 Myself",
			Difficulty:  "basic",
			Score:       80,
			MaxScore:    80,
			CreatedAt:   now - 3600*1000*5,
		},
		{
			ID:          "seed-cloud-4",
			Name:        "星光小队长",
			Avatar:      "tarot/star-cat.svg",
			UnitLabel:   "颜色专项",
			FullContext: "专项测试 · 颜色",
			Difficulty:  "challenge",
			Score:       75,
			MaxScore:    80,
			CreatedAt:   now - 3600*1000*2,
		},
	}
}

func sortEntries(list []RankEntry) {
	sort.Slice(list, func(i, j int) bool {
		if list[i].Score != list[j].Score {
			return list[i].Score > list[j].Score
		}
		return list[i].CreatedAt > list[j].CreatedAt
	})
}

func (s *LeaderboardStore) loadOrSeed() {
	s.mu.Lock()
	defer s.mu.Unlock()

	raw, err := os.ReadFile(s.filePath)
	if err == nil && len(raw) > 0 {
		var loaded []RankEntry
		if err := json.Unmarshal(raw, &loaded); err == nil {
			sortEntries(loaded)
			s.entries = loaded
			return
		}
	}

	s.entries = defaultSeedEntries()
	sortEntries(s.entries)
	if err := s.saveLocked(); err != nil {
		log.Printf("warn: failed to persist initial seed leaderboard: %v", err)
	}
}

func (s *LeaderboardStore) saveLocked() error {
	if s.filePath == "" {
		return nil
	}
	dir := filepath.Dir(s.filePath)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(s.entries, "", "  ")
	if err != nil {
		return err
	}
	tmp := s.filePath + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, s.filePath)
}

func (s *LeaderboardStore) List() []RankEntry {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]RankEntry, len(s.entries))
	copy(out, s.entries)
	return out
}

func (s *LeaderboardStore) Add(e RankEntry) (RankEntry, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	var randBuf [4]byte
	_, _ = rand.Read(randBuf[:])
	e.ID = hex.EncodeToString(randBuf[:]) + "-" + time.Now().Format("150405")
	if e.CreatedAt <= 0 {
		e.CreatedAt = time.Now().UnixMilli()
	}

	s.entries = append(s.entries, e)
	sortEntries(s.entries)
	if len(s.entries) > maxCloudEntries {
		s.entries = s.entries[:maxCloudEntries]
	}

	if err := s.saveLocked(); err != nil {
		return e, err
	}
	return e, nil
}

func setCORS(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func sanitizeText(raw string, maxRunes int) string {
	s := strings.TrimSpace(raw)
	s = strings.ReplaceAll(s, "\n", " ")
	s = strings.ReplaceAll(s, "\r", " ")
	if utf8.RuneCountInString(s) > maxRunes {
		r := []rune(s)
		return string(r[:maxRunes])
	}
	return s
}

func isValidAvatar(avatar string) bool {
	if avatar == "" || len(avatar) > 120 {
		return false
	}
	if strings.Contains(avatar, "..") || strings.HasPrefix(avatar, "/") || strings.Contains(avatar, "://") {
		return false
	}
	return strings.HasPrefix(avatar, "tarot/") || strings.HasPrefix(avatar, "art/")
}

func handleLeaderboard(store *LeaderboardStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		setCORS(w)
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		switch r.Method {
		case http.MethodGet:
			writeJSON(w, http.StatusOK, map[string]any{
				"entries": store.List(),
			})

		case http.MethodPost:
			r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)
			var req struct {
				Name        string `json:"name"`
				Avatar      string `json:"avatar"`
				UnitLabel   string `json:"unitLabel"`
				FullContext string `json:"fullContext"`
				Difficulty  string `json:"difficulty"`
				Score       int    `json:"score"`
				MaxScore    int    `json:"maxScore"`
			}
			if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "请求格式无效"})
				return
			}

			name := sanitizeText(req.Name, 12)
			if name == "" {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "请输入姓名"})
				return
			}
			unitLabel := sanitizeText(req.UnitLabel, 24)
			if unitLabel == "" {
				unitLabel = "单词闯关"
			}
			fullContext := sanitizeText(req.FullContext, 80)
			avatar := strings.TrimSpace(req.Avatar)
			if !isValidAvatar(avatar) {
				avatar = "tarot/sun-fox.svg"
			}
			diff := "basic"
			if req.Difficulty == "challenge" {
				diff = "challenge"
			}
			if req.Score < 0 || req.Score > 500 || req.MaxScore < 0 || req.MaxScore > 500 {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "分数超出有效范围"})
				return
			}

			entry, err := store.Add(RankEntry{
				Name:        name,
				Avatar:      avatar,
				UnitLabel:   unitLabel,
				FullContext: fullContext,
				Difficulty:  diff,
				Score:       req.Score,
				MaxScore:    req.MaxScore,
				CreatedAt:   time.Now().UnixMilli(),
			})
			if err != nil {
				log.Printf("error saving leaderboard: %v", err)
				writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "云端保存失败"})
				return
			}
			writeJSON(w, http.StatusCreated, map[string]any{
				"entry":   entry,
				"entries": store.List(),
			})

		default:
			w.WriteHeader(http.StatusMethodNotAllowed)
		}
	}
}

func main() {
	root := flag.String("root", "dist", "static file directory")
	listen := flag.String("listen", "127.0.0.1:8090", "Legacy leaderboard only (not the Spring API)")
	dataFile := flag.String("data", "data/leaderboard.json", "cloud leaderboard JSON file path")
	flag.Parse()

	store := newLeaderboardStore(*dataFile)
	files := os.DirFS(*root)
	staticHandler := http.FileServer(http.Dir(*root))
	apiHandler := handleLeaderboard(store)

	server := &http.Server{
		Addr:              *listen,
		ReadHeaderTimeout: 5 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path == "/api/leaderboard" {
				apiHandler(w, r)
				return
			}

			name := path.Clean("/" + r.URL.Path)
			if name != "/" {
				info, err := fs.Stat(files, name[1:])
				if err != nil || info.IsDir() {
					http.NotFound(w, r)
					return
				}
			}
			w.Header().Set("X-Content-Type-Options", "nosniff")
			w.Header().Set("Cache-Control", "no-cache")
			staticHandler.ServeHTTP(w, r)
		}),
	}
	log.Printf("WordTrail listening on %s (root=%s, data=%s)", *listen, *root, *dataFile)
	log.Fatal(server.ListenAndServe())
}
