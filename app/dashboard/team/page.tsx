"use client";

import { OrganizationProfile, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { AdminRequired } from "@/components/dashboard/AdminRequired";
import { Avatar } from "@/components/datamatics/Avatar";
import { formatDay } from "@/components/datamatics/format";
import { PageHeader } from "@/components/datamatics/PageHeader";
import { PageSkeleton, SkeletonRows } from "@/components/datamatics/Skeleton";
import { StateFrame } from "@/components/datamatics/StateFrame";
import { GUTTER, TABLE_HEAD, TABLE_ROW } from "@/components/datamatics/styles";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

const COLUMNS =
  "grid grid-cols-[22px_minmax(0,1fr)_64px] gap-3 @3xl/main:grid-cols-[22px_minmax(0,1fr)_minmax(0,1fr)_80px_110px] @3xl/main:gap-4";
const FROM_MEDIUM = "hidden @3xl/main:block";

export default function TeamPage() {
  const { isLoaded, orgRole } = useAuth();
  const currentWorkspace = useQuery(api.workspaces.getCurrentWorkspace);
  const members = useQuery(
    api.memberships.listWorkspaceMembers,
    currentWorkspace?.workspace ? {} : "skip",
  );

  if (!isLoaded || currentWorkspace === undefined) return <PageSkeleton />;

  if ((currentWorkspace?.role ?? orgRole) !== "org:admin") {
    return (
      <AdminRequired>
        Ask an admin to invite people or change their roles.
      </AdminRequired>
    );
  }

  return (
    <>
      <PageHeader
        title="Team"
        meta={
          members &&
          `${members.length} member${members.length === 1 ? "" : "s"}`
        }
      />

      {members === undefined ? (
        <SkeletonRows
          rows={3}
          className={cn(COLUMNS, "h-11")}
          columns={["size-5", "w-32", cn("w-40", FROM_MEDIUM), "w-12", cn("w-16", FROM_MEDIUM)]}
        />
      ) : members.length === 0 ? (
        <div className={cn("py-8", GUTTER)}>
          <StateFrame
            title="No members yet"
            body="Members appear here once they accept an invitation. Invite people below."
          />
        </div>
      ) : (
        <div>
          <div className={cn(TABLE_HEAD, COLUMNS)}>
            <span aria-hidden />
            <span>Name</span>
            <span className={FROM_MEDIUM}>Email</span>
            <span>Role</span>
            <span className={FROM_MEDIUM}>Joined</span>
          </div>
          <div role="list" aria-label="Members">
            {members.map((member) => (
              <div
                key={member._id}
                role="listitem"
                className={cn(TABLE_ROW, COLUMNS, "min-h-11")}
              >
                <Avatar id={member.clerkUserId} name={member.name} />
                <span className="truncate text-sm">{member.name}</span>
                <span
                  className={cn(
                    "data truncate text-[12px] text-muted-foreground",
                    FROM_MEDIUM,
                  )}
                >
                  {member.email || member.clerkUserId}
                </span>
                <span className="text-[13px]">
                  {member.role === "org:admin" ? "Admin" : "Member"}
                </span>
                <span
                  className={cn(
                    "data text-[12px] text-muted-foreground",
                    FROM_MEDIUM,
                  )}
                >
                  {formatDay(member.createdAt)}{" "}
                  {new Date(member.createdAt).getFullYear()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <section className={cn("border-t border-rule py-8", GUTTER)}>
        <h2 className="text-[17px] leading-6 font-semibold tracking-[-0.02em]">
          Invitations and roles
        </h2>
        <div className="mt-5 overflow-x-auto">
          <OrganizationProfile routing="hash" />
        </div>
      </section>
    </>
  );
}
