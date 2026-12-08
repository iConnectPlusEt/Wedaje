// Wraps every page so it fades in briefly on arrival, like an app (opacity only; see .page-in in globals.css).
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
