import { ProgramsScreen } from "@/ui/screens/Programs";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProgramsScreen programId={id} />;
}
