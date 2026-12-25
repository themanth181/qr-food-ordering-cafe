import { notFound, redirect } from "next/navigation";

export default async function StaffLoginPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  if (role !== "vendor" && role !== "admin") notFound();
  redirect(role === "admin" ? "/admin" : "/vendor");
}
