package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"
)

func openStore(t *testing.T, path string) *LeaderboardStore {
	t.Helper()
	store, err := newLeaderboardStore(path)
	if err != nil {
		t.Fatal(err)
	}
	return store
}

func fileContents(t *testing.T, path string) string {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func postScore(store *LeaderboardStore) int {
	req := httptest.NewRequest(http.MethodPost, "/api/leaderboard",
		strings.NewReader(`{"name":"0123456789abcdef","score":10,"maxScore":10}`))
	res := httptest.NewRecorder()
	handleLeaderboard(store)(res, req)
	return res.Code
}

func TestMissingVersusEmptyAndRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "data", "ranks.json")
	store := openStore(t, path)
	if len(store.List()) != 4 {
		t.Fatal("missing board should be seeded")
	}
	if err := os.WriteFile(path, []byte("[]"), 0600); err != nil {
		t.Fatal(err)
	}
	store = openStore(t, path)
	if len(store.List()) != 0 {
		t.Fatal("valid empty board was seeded")
	}
	if postScore(store) != http.StatusCreated {
		t.Fatal("post failed")
	}
	restored := openStore(t, path).List()
	if !reflect.DeepEqual(restored, store.List()) || restored[0].Name != "0123456789abcdef" {
		t.Fatal(restored)
	}
}

func TestInvalidInputIsPreserved(t *testing.T) {
	for i, raw := range []string{"", "[", "null", "{}", "[{}]", "[null]", "[] {}", "[{\"future\":1}]", "[\"bad\"]"} {
		t.Run(fmt.Sprint(i), func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "original.json")
			if err := os.WriteFile(path, []byte(raw), 0600); err != nil {
				t.Fatal(err)
			}
			if _, err := newLeaderboardStore(path); err == nil {
				t.Fatal("invalid input accepted")
			}
			if fileContents(t, path) != raw {
				t.Fatal("original file changed")
			}
		})
	}
}

func TestUnreadableTargetsDoNotSeed(t *testing.T) {
	dir := t.TempDir()
	if _, err := newLeaderboardStore(dir); err == nil {
		t.Fatal("accepted directory")
	}
	link := filepath.Join(dir, "link")
	if err := os.Symlink("missing", link); err != nil {
		t.Skip(err)
	}
	if _, err := newLeaderboardStore(link); err == nil {
		t.Fatal("accepted dangling symlink")
	}
	if target, err := os.Readlink(link); err != nil || target != "missing" {
		t.Fatal("link replaced")
	}
}

func TestReadOnlyOrChangedBoardCannotPublishCandidate(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "leaderboard.json")
	store := openStore(t, path)
	before, raw := store.List(), fileContents(t, path)
	if err := os.Chmod(path, 0400); err != nil {
		t.Fatal(err)
	}
	if postScore(store) != http.StatusInternalServerError {
		t.Fatal("read-only POST succeeded")
	}
	if !reflect.DeepEqual(before, store.List()) || fileContents(t, path) != raw {
		t.Fatal("read-only POST changed state")
	}
	if err := os.Chmod(path, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte("broken"), 0600); err != nil {
		t.Fatal(err)
	}
	if postScore(store) != http.StatusInternalServerError {
		t.Fatal("external change ignored")
	}
	if !reflect.DeepEqual(before, store.List()) || fileContents(t, path) != "broken" {
		t.Fatal("failed save changed state")
	}
	if files, err := os.ReadDir(dir); err != nil || len(files) != 1 {
		t.Fatal("temporary file leaked")
	}
}

func TestConcurrentTiesStaySortedAndSurviveRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "ranks.json")
	store := openStore(t, path)
	var wg sync.WaitGroup
	for i := 0; i < 16; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := store.Add(RankEntry{Name: "A", Score: 100, MaxScore: 100, CreatedAt: 42}); err != nil {
				t.Error(err)
			}
			_ = store.List()
		}()
	}
	wg.Wait()
	before := store.List()
	if len(before) != 20 || !reflect.DeepEqual(before, openStore(t, path).List()) {
		t.Fatal("lost or reordered entries")
	}
}
