import { SessionScreen } from "@/ui/screens/Session";

export default async function Page({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  return <SessionScreen programId={programId} />;
}
