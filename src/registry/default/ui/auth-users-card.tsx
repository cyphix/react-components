import type { AuthUser } from "@/registry/default/lib/auth-client";
import { useAdminDeleteUser, useAdminUpdateUser, useAdminUsers, useMe } from "@/registry/default/lib/auth-hooks";
import {
  Fingerprint,
  KeyRound,
  MoreHorizontal,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CreateUserDialog } from "./create-user-dialog";
import { EditUserDialog } from "./edit-user-dialog";
import { PasswordDialog } from "./password-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { adminAvatarUrl } from "@/registry/default/lib/auth-account";

const ROLE_ITEMS = { user: "User", admin: "Admin" };
const PAGE_SIZES = [10, 25, 50, 100];

function signInMethods(user: AuthUser) {
  const methods = [];
  if (user.hasPassword) methods.push({ label: "Password", icon: KeyRound });
  if (user.passkeyCount > 0)
    methods.push({
      label: `${user.passkeyCount} passkey${user.passkeyCount === 1 ? "" : "s"}`,
      icon: Fingerprint,
    });
  if (user.oidcLinked) methods.push({ label: "OIDC", icon: ShieldCheck });
  return methods;
}

function SignInMethods({ user }: { user: AuthUser }) {
  const methods = signInMethods(user);
  return methods.length ? (
    <span className="text-muted-foreground flex items-center gap-2">
      {methods.map((method) => (
        <span key={method.label} role="img" aria-label={method.label} title={method.label}>
          <method.icon className="size-4" aria-hidden="true" />
        </span>
      ))}
    </span>
  ) : <span className="text-muted-foreground">None</span>;
}

export function UsersCard({
  adminAvatarPath,
  avatarBaseUrl,
}: { adminAvatarPath?: (id: number) => string; avatarBaseUrl?: string } = {}) {
  const { data: me } = useMe();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { data: users, isLoading, isPlaceholderData, error } = useAdminUsers(page, pageSize);
  const totalPages = Math.max(1, Math.ceil((users?.total ?? 0) / pageSize));
  // Deleting the last user on the last page leaves the current page out of range.
  if (users && !isPlaceholderData && page > totalPages) setPage(totalPages);
  const updateUser = useAdminUpdateUser();
  const deleteUser = useAdminDeleteUser();

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AuthUser | null>(null);
  const [resetTarget, setResetTarget] = useState<AuthUser | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AuthUser | null>(null);

  const update = (
    id: number,
    input: Parameters<typeof updateUser.mutate>[0]["input"],
  ) =>
    updateUser.mutate(
      { id, input },
      { onError: (err) => toast.error(err.message) },
    );

  return (
    <Card className="@container min-w-0">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Users</CardTitle>
            <CardDescription>
              Manage accounts, roles and sign-in methods.
            </CardDescription>
          </div>
          <Button
            onClick={() => setCreateOpen(true)}
            size="sm"
            variant="outline"
          >
            <Plus /> Create user
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : error ? (
          <p className="text-destructive text-sm">{error.message}</p>
        ) : (
          <>
          <Table className="min-w-64 table-fixed">
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead className="w-26">Role</TableHead>
                <TableHead className="hidden w-22 @xl:table-cell">Status</TableHead>
                <TableHead className="hidden w-22 @lg:table-cell">Methods</TableHead>
                <TableHead className="bg-card sticky right-0 z-10 w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users?.nodes.map((user) => {
                const isSelf = user.id === me?.id;
                return (
                  <TableRow
                    className={user.disabled ? "text-muted-foreground" : undefined}
                    key={user.id}
                  >
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-2">
                        <Avatar className="size-8">
                          <AvatarImage
                            src={adminAvatarUrl(user, adminAvatarPath, avatarBaseUrl)}
                          />
                          <AvatarFallback>
                            {user.username.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 font-medium">
                            <span className="truncate" title={user.username}>
                              {user.username}
                            </span>
                            {isSelf && <Badge variant="outline">you</Badge>}
                          </div>
                          <div className="text-muted-foreground truncate text-xs" title={user.email ?? undefined}>
                            {user.email ?? "—"}
                          </div>
                          {user.disabled && (
                            <span className="text-muted-foreground text-xs @xl:hidden">Disabled</span>
                          )}
                          <div className="mt-1 @lg:hidden">
                            <SignInMethods user={user} />
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        disabled={isSelf}
                        items={ROLE_ITEMS}
                        onValueChange={(value) => {
                          if (value == null) return;
                          update(user.id, { role: value });
                        }}
                        value={user.role}
                      >
                        <SelectTrigger className="w-full" aria-label={`Role for ${user.username}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="user">User</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="hidden @xl:table-cell">
                      {user.disabled ? (
                        <Badge variant="outline">Disabled</Badge>
                      ) : (
                        <Badge>Active</Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden @lg:table-cell">
                      <SignInMethods user={user} />
                    </TableCell>
                    <TableCell className="bg-card sticky right-0 z-10">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={`Actions for ${user.username}`}
                          render={<Button size="icon" variant="ghost" />}
                        >
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditTarget(user)}>
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setResetError(null);
                              setResetTarget(user);
                            }}
                          >
                            Reset password
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={isSelf}
                            onClick={() =>
                              update(user.id, {
                                disabled: !user.disabled,
                              })
                            }
                          >
                            {user.disabled ? "Enable" : "Disable"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(user)}
                            variant="destructive"
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Rows per page</span>
              <Select
                onValueChange={(value) => {
                  if (value == null) return;
                  setPageSize(Number(value));
                  setPage(1);
                }}
                value={String(pageSize)}
              >
                <SelectTrigger aria-label="Rows per page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map((size) => (
                    <SelectItem key={size} value={String(size)}>{size}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <nav aria-label="Pagination" className="flex items-center gap-2">
              <Button disabled={page <= 1} onClick={() => setPage(page - 1)} size="sm" variant="outline">
                Previous
              </Button>
              <span aria-live="polite">Page {page} of {totalPages}</span>
              <Button disabled={page >= totalPages} onClick={() => setPage(page + 1)} size="sm" variant="outline">
                Next
              </Button>
            </nav>
          </div>
          </>
        )}
      </CardContent>

      <CreateUserDialog onOpenChange={setCreateOpen} open={createOpen} />

      {editTarget && (
        <EditUserDialog
          isSelf={!me || me.id === editTarget.id}
          key={editTarget.id}
          onOpenChange={(next) => {
            if (!next) setEditTarget(null);
          }}
          open
          user={editTarget}
        />
      )}

      <PasswordDialog
        isPending={updateUser.isPending}
        onOpenChange={(next) => {
          if (!next) setResetTarget(null);
        }}
        onSubmit={({ newPassword }) => {
          if (!resetTarget) return;
          setResetError(null);
          updateUser.mutate(
            { id: resetTarget.id, input: { password: newPassword } },
            {
              onSuccess: () => {
                toast.success(`Password reset for ${resetTarget.username}`);
                setResetTarget(null);
              },
              onError: (err) => setResetError(err.message),
            },
          );
        }}
        open={resetTarget !== null}
        requireCurrent={false}
        serverError={resetError}
        submitLabel="Reset password"
        title={
          resetTarget
            ? `Reset password for ${resetTarget.username}`
            : "Reset password"
        }
      />

      <Dialog
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null);
        }}
        open={deleteTarget !== null}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {deleteTarget?.username}?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setDeleteTarget(null)} variant="outline">
              Cancel
            </Button>
            <Button
              disabled={deleteUser.isPending}
              onClick={() => {
                if (!deleteTarget) return;
                deleteUser.mutate(deleteTarget.id, {
                  onSuccess: () => {
                    toast.success(`${deleteTarget.username} deleted`);
                    setDeleteTarget(null);
                  },
                  onError: (err) => toast.error(err.message),
                });
              }}
              variant="destructive"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
