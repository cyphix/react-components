import { useForm } from "@tanstack/react-form";
import { useId } from "react";
import { z } from "zod";
import { useChangePassword, useLogout } from "@/registry/default/lib/auth-hooks";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { passwordPairSchema } from "./auth-password";

const schema = passwordPairSchema.safeExtend({
  currentPassword: z.string().min(1, "Enter your current password"),
}).refine((values) => values.newPassword !== values.currentPassword, {
  path: ["newPassword"],
  message: "Choose a password different from your current password",
});

const fields = [
  { name: "currentPassword", label: "Current password", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm password", autoComplete: "new-password" },
] as const;

export interface AuthChangePasswordPageProps {
  title?: string;
  description?: string;
  onSuccess: () => void;
  onSignedOut: () => void;
}

export function AuthChangePasswordPage({
  title = "Change your password",
  description = "Replace your initial password before continuing.",
  onSuccess,
  onSignedOut,
}: AuthChangePasswordPageProps) {
  const id = useId();
  const changePassword = useChangePassword();
  const logout = useLogout();
  const pending = changePassword.isPending || logout.isPending;
  const error = logout.error ?? changePassword.error;
  const form = useForm({
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
    validators: { onSubmit: schema },
    onSubmit: ({ value: { currentPassword, newPassword } }) => {
      logout.reset();
      changePassword.mutate({ currentPassword, newPassword }, {
        onSuccess: () => {
          form.reset();
          onSuccess();
        },
      });
    },
  });

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle><h1>{title}</h1></CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (pending) return;
              if (changePassword.error) changePassword.reset();
              void form.handleSubmit();
            }}
          >
            <FieldGroup>
              {fields.map(({ name, label, autoComplete }) => (
                <form.Field key={name} name={name}>
                  {(field) => {
                    const inputId = `${id}-${name}`;
                    const invalid = field.state.meta.errors.length > 0;
                    return (
                      <Field data-invalid={invalid || undefined}>
                        <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
                        <Input
                          id={inputId}
                          name={name}
                          type="password"
                          autoComplete={autoComplete}
                          aria-invalid={invalid || undefined}
                          aria-describedby={invalid ? `${inputId}-error` : undefined}
                          value={field.state.value}
                          onBlur={field.handleBlur}
                          onChange={(event) => {
                            if (changePassword.error) changePassword.reset();
                            field.handleChange(event.target.value);
                          }}
                          disabled={pending}
                        />
                        <FieldError id={`${inputId}-error`} errors={field.state.meta.errors} />
                      </Field>
                    );
                  }}
                </form.Field>
              ))}
              {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
            </FieldGroup>
            <div className="flex flex-col gap-2">
              <Button type="submit" disabled={pending}>
                {changePassword.isPending ? "Changing password…" : "Change password"}
              </Button>
              <Button type="button" variant="outline" disabled={pending} onClick={() => {
                changePassword.reset();
                logout.mutate(undefined, { onSuccess: onSignedOut });
              }}>
                {logout.isPending ? "Signing out…" : "Sign out"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
