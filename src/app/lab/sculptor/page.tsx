import { Editor } from "@/components/GraphLab";
import { Frame } from "@/components/Frame";
export default function Page() {
  return (
    <Frame id={7} lab>
      <Editor mode="sculpt" />
    </Frame>
  );
}
