import { Bold, Italic, Heading1, Heading2, Link, Image, Code } from "lucide-react";

export const actions = [
  { icon: Bold, before: "**", after: "**", label: "Bold", key: "b" },
  { icon: Italic, before: "_", after: "_", label: "Italic", key: "i" },
  { icon: Heading1, before: "# ", after: "", label: "H1" },
  { icon: Heading2, before: "## ", after: "", label: "H2" },
  { icon: Link, before: "[", after: "](url)", label: "Link", key: "k" },
  { icon: Image, before: "![alt](", after: ")", label: "Image" },
  { icon: Code, before: "`", after: "`", label: "Code" },
];
