import { EXPLORER_FILES, explorerFull, kindOfFile, type ExplorerFile } from "@/lib/explorer";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return EXPLORER_FILES.map((file) => ({ file }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return Response.json(explorerFull(kindOfFile(file as ExplorerFile)));
}
