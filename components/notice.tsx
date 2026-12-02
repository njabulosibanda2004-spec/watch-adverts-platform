export function Notice({
  children,
  tone = "info",
}: {
  children: React.ReactNode;
  tone?: "info" | "success" | "error";
}) {
  const styles = {
    info: "bg-blue-50 text-blue-900",
    success: "bg-green-50 text-green-800",
    error: "bg-red-50 text-red-800",
  };
  return <div role="status" className={`rounded-xl px-4 py-3 text-sm ${styles[tone]}`}>{children}</div>;
}
