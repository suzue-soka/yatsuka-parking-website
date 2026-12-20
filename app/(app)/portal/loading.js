// Shown inside the dashboard frame while the next page loads: the sidebar stays, the content area shows grey boxes.
export default function Loading() {
  return (
    <div className="pd-skel" role="status" aria-label="読み込み中">
      <span className="pd-skel-title" />
      <span className="pd-skel-card" />
      <span className="pd-skel-card" />
    </div>
  );
}
