"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { Overlay } from "@/components/datamatics/Overlay";
import type { NavItem } from "./nav";

export function CommandMenu({
  open,
  onOpenChange,
  groups,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: { heading: string; items: NavItem[] }[];
}) {
  const router = useRouter();
  return (
    <Overlay
      open={open}
      onOpenChange={onOpenChange}
      title="Go to a page"
      hideHeader
      className="top-[15vh] max-w-[640px] translate-y-0"
    >
      <Command label="Go to a page" loop>
        <Command.Input
          autoFocus
          placeholder="Go to a page"
          className="h-12 w-full border-b border-border bg-transparent px-4 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:outline-none"
        />
        <Command.List className="max-h-[50vh] overflow-y-auto pb-2">
          <Command.Empty className="px-4 py-6 text-sm text-muted-foreground">
            No page has that name.
          </Command.Empty>
          {groups.map((group) => (
            <Command.Group
              key={group.heading}
              heading={group.heading}
              className="[&_[cmdk-group-heading]]:signal-label [&_[cmdk-group-heading]]:px-4 [&_[cmdk-group-heading]]:pt-5 [&_[cmdk-group-heading]]:pb-2"
            >
              {group.items.map((item) => (
                <Command.Item
                  key={item.href}
                  value={item.label}
                  onSelect={() => {
                    onOpenChange(false);
                    router.push(item.href);
                  }}
                  className="group flex h-9 cursor-pointer items-center gap-3 px-4 text-sm data-[selected=true]:bg-foreground data-[selected=true]:text-background"
                >
                  <item.icon
                    aria-hidden
                    className="size-4 text-muted-foreground group-data-[selected=true]:text-background"
                  />
                  {item.label}
                </Command.Item>
              ))}
            </Command.Group>
          ))}
        </Command.List>
      </Command>
    </Overlay>
  );
}
