export const Disclaimer = ({ className = "" }) => (
  <p
    role="note"
    className={`text-center text-xs leading-relaxed text-slate-500 ${className}`}
  >
    <span className="font-semibold text-slate-400">Disclaimer:</span> InnovestAI
    is for educational purposes only and does not constitute financial,
    investment or trading advice. Market data and AI-generated insights may be
    delayed, incomplete or inaccurate. By using this site you accept that you do
    so at your own risk, and that you are solely responsible for any decisions
    you make.
  </p>
);
