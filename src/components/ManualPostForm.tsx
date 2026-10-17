import { Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cells, members, type CellId, type MemberId } from "../../shared/domain";
import type { InstagramPost } from "../data/instagram-posts";

export function ManualPostForm({ onClose, onCreated }: { onClose: () => void; onCreated: (post: InstagramPost) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [cellId, setCellId] = useState<CellId>(cells[0].id);
  const [memberId, setMemberId] = useState<MemberId>(members[0].id);
  const [value, setValue] = useState("");
  const [publishedAt, setPublishedAt] = useState(todayInJapan());
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    dialog?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ cellId, memberId, value, publishedAt, url, caption })
      });
      const result = await response.json() as { post?: InstagramPost; error?: string };
      if (!response.ok || !result.post) throw new Error(result.error || `保存に失敗しました (${response.status})`);
      onCreated(result.post);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存に失敗しました");
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="post-dialog manual-post-dialog"
      aria-labelledby="manual-post-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="post-dialog-content">
        <header className="post-dialog-header">
          <div><p className="eyebrow">NEW DISCOVERY</p><h2 id="manual-post-title">新しい投稿を登録</h2></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="登録画面を閉じる"><X size={22} aria-hidden="true" /></button>
        </header>
        <form className="manual-post-form" onSubmit={handleSubmit}>
          <div className="manual-form-grid">
            <label>お題<select value={cellId} onChange={(event) => setCellId(event.target.value as CellId)}>{cells.map((cell) => <option key={cell.id} value={cell.id}>{cell.title}</option>)}</select></label>
            <label>メンバー<select value={memberId} onChange={(event) => setMemberId(event.target.value as MemberId)}>{members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
            <label>記録値<input required maxLength={32} value={value} onChange={(event) => setValue(event.target.value)} placeholder="例：2,500kcal" /></label>
            <label>投稿日<input required type="date" value={publishedAt} onChange={(event) => setPublishedAt(event.target.value)} /></label>
            <label className="manual-form-wide">Instagram投稿URL<input required type="url" inputMode="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://www.instagram.com/p/.../" /></label>
            <label className="manual-form-wide">投稿本文（任意）<textarea maxLength={5000} rows={4} value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="写真は保存せず、本文と記録値だけを登録します。" /></label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="manual-form-actions">
            <button type="button" className="secondary-button" onClick={onClose}>キャンセル</button>
            <button type="submit" className="primary-button" disabled={saving}><Plus size={17} aria-hidden="true" />{saving ? "保存中…" : "投稿を登録"}</button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

function todayInJapan() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
