"""fx-embed 的 VxTwitter 備援解析測試（離線、不需瀏覽器）。

背景：FxTwitter API 對部分敏感／年齡限制推文會回 404 NOT_FOUND，
但推文其實還在；fx-embed 會改用 VxTwitter API 並正規化成 FxTwitter 的資料結構。
行為測試會把 index.html 中 `[vx-fallback:start]` … `[vx-fallback:end]` 的純函數區塊
直接擷出來交給 Node 執行，因此測的是實際上線的程式碼本身。
"""
from json import dumps, loads
from pathlib import Path
import shutil
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "fx-embed" / "index.html"

NODE_HARNESS = r"""
const chunks = [];
process.stdin.on("data", (d) => chunks.push(d));
process.stdin.on("end", () => {
  const { js, cases } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  const api = new Function(js + "\nreturn { extractHandle, normalizeVxTweet };")();
  const out = cases.map((c) => {
    try {
      const value = c.fn === "extractHandle"
        ? api.extractHandle(c.input)
        : api.normalizeVxTweet(c.input, c.id);
      return { ok: true, value };
    } catch (err) {
      return { ok: false, error: String(err && err.message) };
    }
  });
  process.stdout.write(JSON.stringify(out));
});
"""

# 取自 https://api.vxtwitter.com/Opium_Dee/status/1691896572823339390
# （FxTwitter 對這則推文回 404，正是備援機制要處理的情境）
SENSITIVE_TWEET = {
    "allSameType": True, "article": None, "combinedMediaUrl": None,
    "communityNote": None, "conversationID": "1691896572823339390",
    "date": "Wed Aug 16 19:35:51 +0000 2023", "date_epoch": 1692214551,
    "hasMedia": True, "hashtags": ["IshowSpeed", "Leaked"], "lang": "en",
    "likes": 4945,
    "mediaURLs": ["https://video.twimg.com/ext_tw_video/1691896526178590720/pu/vid/1280x592/_qySOHUau5JYy2fF.mp4"],
    "media_extended": [{
        "altText": None, "duration_millis": 12271, "id_str": "1691896526178590720",
        "size": {"height": 592, "width": 1280},
        "thumbnail_url": "https://pbs.twimg.com/ext_tw_video_thumb/1691896526178590720/pu/img/cQRIUTD8P24xnfjH.jpg",
        "type": "video",
        "url": "https://video.twimg.com/ext_tw_video/1691896526178590720/pu/vid/1280x592/_qySOHUau5JYy2fF.mp4",
    }],
    "pollData": None, "possibly_sensitive": True, "qrt": None, "qrtURL": None,
    "replies": 316, "replyingTo": None, "replyingToID": None, "retweet": None,
    "retweetURL": None, "retweets": 497,
    "text": "IshowSpeed accidentally showed his dick live on stream\n\n#IshowSpeed #Leaked",
    "tweetID": "1691896572823339390",
    "tweetURL": "https://twitter.com/Opium_Dee/status/1691896572823339390",
    "user_name": "HOODBYAIR", "user_screen_name": "Opium_Dee",
    "user_profile_image_url": "https://pbs.twimg.com/profile_images/1/cjYj6_Vd_normal.jpg",
}

MIXED_MEDIA = {
    "tweetID": "1577730467436138524",
    "tweetURL": "https://twitter.com/Twitter/status/1577730467436138524",
    "text": "mixed", "user_name": "Twitter", "user_screen_name": "Twitter",
    "possibly_sensitive": False,
    "media_extended": [
        {"type": "image", "url": "https://pbs.twimg.com/media/A.jpg",
         "thumbnail_url": "https://pbs.twimg.com/media/A.jpg",
         "size": {"width": 1179, "height": 1007}, "altText": "kermit"},
        {"type": "video", "url": "https://video.twimg.com/tweet_video/B.mp4",
         "thumbnail_url": "https://pbs.twimg.com/tweet_video_thumb/B.jpg",
         "size": {"width": 194, "height": 206}, "duration_millis": 0},
        {"type": "video", "url": "https://video.twimg.com/ext_tw_video/C.mp4",
         "thumbnail_url": "https://pbs.twimg.com/ext_tw_video_thumb/C.jpg",
         "size": {"width": 1280, "height": 592}, "duration_millis": 15000},
    ],
}


def fallback_block(source: str) -> str:
    start = source.index("[vx-fallback:start]")
    end = source.index("/* [vx-fallback:end]")
    body = source[start:end]
    return body[body.index("function extractHandle"):]


class FallbackWiringTest(unittest.TestCase):
    """備援是否真的接在查詢主流程上（避免改到一半被靜態回退）。"""

    @classmethod
    def setUpClass(cls):
        cls.source = PAGE.read_text(encoding="utf-8")

    def test_page_exists(self):
        self.assertTrue(PAGE.exists(), f"找不到頁面：{PAGE}")

    def test_vxtwitter_api_base_declared(self):
        self.assertIn("const VX_API_BASE = 'https://api.vxtwitter.com/'", self.source)

    def test_lookup_still_prefers_fxtwitter(self):
        # FxTwitter 仍是主來源，VxTwitter 只在拿不到推文時才查詢
        self.assertIn("fx = await fetchJson(API_BASE + id, ctrl.signal)", self.source)
        self.assertLess(self.source.index("fx = await fetchJson(API_BASE + id"),
                        self.source.index("await fetchJson(`${VX_API_BASE}"))

    def test_lookup_falls_back_with_handle_and_id(self):
        self.assertIn(
            "await fetchJson(`${VX_API_BASE}${extractHandle(raw)}/status/${id}`, ctrl.signal)",
            self.source,
        )

    def test_fallback_runs_only_when_fx_has_no_tweet(self):
        self.assertIn("if(!tweet){", self.source)
        self.assertIn("if(vx.data && vx.data.tweetID) tweet = normalizeVxTweet(vx.data, id)", self.source)

    def test_timeout_still_surfaces_abort_message(self):
        # 逾時必須往上丟，否則會被誤判成「找不到推文」
        self.assertIn("if(ctrl.signal.aborted) throw err", self.source)

    def test_original_error_messages_preserved(self):
        for msg in ("🔒 此推文來自受保護的帳戶，無法存取",
                    "❌ 找不到此推文，可能已被刪除",
                    "⚠️ API 暫時無法使用，請稍後再試"):
            with self.subTest(msg=msg):
                self.assertIn(msg, self.source)

    def test_render_still_consumes_normalized_tweet(self):
        self.assertIn("render(tweet);", self.source)
        self.assertNotIn("render(data.tweet);", self.source)


@unittest.skipUnless(shutil.which("node"), "此環境沒有 Node，跳過正規化行為測試")
class NormalizeBehaviorTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.js = fallback_block(PAGE.read_text(encoding="utf-8"))

    def run_js(self, cases):
        payload = dumps({"js": self.js, "cases": cases})
        proc = subprocess.run(["node", "-e", NODE_HARNESS], input=payload,
                              capture_output=True, text=True, timeout=30)
        self.assertEqual(proc.returncode, 0, proc.stderr[-2000:])
        return loads(proc.stdout)

    def test_extract_handle(self):
        cases = [
            {"fn": "extractHandle", "input": "https://x.com/Opium_Dee/status/1691896572823339390"},
            {"fn": "extractHandle", "input": "https://twitter.com/Foo_Bar/status/1"},
            {"fn": "extractHandle", "input": "https://x.com/status/1691896572823339390"},
            {"fn": "extractHandle", "input": "1691896572823339390"},
            {"fn": "extractHandle", "input": "https://vxtwitter.com/Opium_Dee/status/1"},
        ]
        results = self.run_js(cases)
        for r in results:
            self.assertTrue(r["ok"], r.get("error"))
        self.assertEqual([r["value"] for r in results],
                         ["Opium_Dee", "Foo_Bar", "Twitter", "Twitter", "Opium_Dee"])

    def test_sensitive_tweet_matches_renderer_contract(self):
        r = self.run_js([{"fn": "normalizeVxTweet", "input": SENSITIVE_TWEET,
                          "id": "1691896572823339390"}])[0]
        self.assertTrue(r["ok"], r.get("error"))
        t = r["value"]
        self.assertEqual(t["id"], "1691896572823339390")
        self.assertEqual(t["url"], "https://x.com/Opium_Dee/status/1691896572823339390")
        self.assertEqual(t["author"]["screen_name"], "Opium_Dee")
        self.assertEqual(t["author"]["name"], "HOODBYAIR")
        self.assertEqual(t["created_timestamp"], 1692214551)
        self.assertEqual((t["likes"], t["retweets"], t["replies"]), (4945, 497, 316))
        self.assertTrue(t["possibly_sensitive"])          # 敏感遮罩照常生效
        self.assertEqual(len(t["media"]["all"]), 1)
        m = t["media"]["all"][0]
        self.assertEqual(m["type"], "video")
        self.assertEqual(m["url"], SENSITIVE_TWEET["media_extended"][0]["url"])
        self.assertEqual(m["thumbnail_url"], SENSITIVE_TWEET["media_extended"][0]["thumbnail_url"])
        self.assertEqual((m["width"], m["height"]), (1280, 592))
        self.assertAlmostEqual(m["duration"], 12.271)
        self.assertIsNone(t["views"])                     # VxTwitter 沒有瀏覽數

    def test_media_type_mapping(self):
        r = self.run_js([{"fn": "normalizeVxTweet", "input": MIXED_MEDIA,
                          "id": "1577730467436138524"}])[0]
        self.assertTrue(r["ok"], r.get("error"))
        media = r["value"]["media"]["all"]
        # image → photo、無時長的 tweet_video → gif（走 convertGifUrl）、有時長 → video
        self.assertEqual([m["type"] for m in media], ["photo", "gif", "video"])
        self.assertEqual(media[0]["alt_text"], "kermit")
        self.assertIsNone(media[1]["duration"])
        self.assertAlmostEqual(media[2]["duration"], 15)
        self.assertFalse(r["value"]["possibly_sensitive"])

    def test_legacy_media_urls_only(self):
        payload = {"tweetID": "1", "text": "legacy", "possibly_sensitive": False,
                   "mediaURLs": ["https://video.twimg.com/x/vid.mp4",
                                 "https://pbs.twimg.com/media/Y.jpg"]}
        r = self.run_js([{"fn": "normalizeVxTweet", "input": payload, "id": "1"}])[0]
        self.assertTrue(r["ok"], r.get("error"))
        self.assertEqual([m["type"] for m in r["value"]["media"]["all"]], ["video", "photo"])

    def test_text_only_tweet_has_no_media(self):
        r = self.run_js([{"fn": "normalizeVxTweet",
                          "input": {"tweetID": "1", "text": "just words"}, "id": "1"}])[0]
        self.assertTrue(r["ok"], r.get("error"))
        self.assertIsNone(r["value"]["media"])
        self.assertEqual(r["value"]["url"], "")

    def test_id_falls_back_to_requested_id(self):
        r = self.run_js([{"fn": "normalizeVxTweet",
                          "input": {"text": "no id"}, "id": "1691896572823339390"}])[0]
        self.assertTrue(r["ok"], r.get("error"))
        self.assertEqual(r["value"]["id"], "1691896572823339390")


if __name__ == "__main__":
    unittest.main()
