export default function Footer() {
  return (
    <footer className="bg-white border-t border-slate-200 mt-auto">
      <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row justify-between items-center gap-2">
        <p className="text-xs text-slate-500 text-center sm:text-left">
          © {new Date().getFullYear()} TaskTracker. Усі права захищено.
        </p>
      </div>
    </footer>
  );
}
