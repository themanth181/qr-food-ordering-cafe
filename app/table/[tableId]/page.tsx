import { notFound } from "next/navigation";
import TableOrderClient from "./TableOrderClient";

export default async function TablePage({
  params,
}: {
  params: Promise<{ tableId: string }>;
}) {
  const { tableId } = await params;
  const tableNumber = Number(tableId);
  if (!Number.isInteger(tableNumber) || tableNumber < 1 || tableNumber > 6) {
    notFound();
  }
  return <TableOrderClient tableId={tableNumber} />;
}
