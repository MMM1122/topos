import "./workspace.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "@fontsource/ibm-plex-mono/400.css";
import "katex/dist/katex.min.css";
import "./globals.css";
import { Shell } from "../components/Shell";
import { WebAnalytics } from "../components/WebAnalytics";
export const metadata = {
  title: "TOPOS — The Architecture of Thought",
  referrer: "strict-origin",
  description:
    "An interactive laboratory for computational cognition. Explore graphs, attention and representation change.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
        {process.env.VERCEL_ENV === "production" && <WebAnalytics />}
      </body>
    </html>
  );
}
