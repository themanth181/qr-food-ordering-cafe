import { notFound } from "next/navigation";
import StaffLogin from "./StaffLogin";

export default async function StaffLoginPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  if (role !== "vendor" && role !== "admin") notFound();
  return <StaffLogin role={role} />;
}
