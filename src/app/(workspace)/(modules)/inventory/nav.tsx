import Link from "next/link";

const links = [
  { id: "alerts", href: "/inventory", label: "Alerts" },
  { id: "items", href: "/inventory/items", label: "Items" },
  { id: "stores", href: "/inventory/stores", label: "Stores" },
  { id: "movements", href: "/inventory/movements", label: "History" },
  { id: "suppliers", href: "/inventory/suppliers", label: "Suppliers" },
  { id: "orders", href: "/inventory/orders", label: "Purchase orders" },
  { id: "equipment", href: "/inventory/equipment", label: "Equipment" },
] as const;

export function InventoryNav({ current }: { current: (typeof links)[number]["id"] }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Inventory">
      {links.map((link) => (
        <Link
          key={link.id}
          href={link.href}
          className={`rounded-lg px-3 py-1.5 text-sm ${link.id === current ? "bg-blue-800 text-white" : "border border-blue-200 bg-white text-blue-900"}`}
          aria-current={link.id === current ? "page" : undefined}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
