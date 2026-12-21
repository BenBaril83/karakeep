"use client";

import React from "react";
import { ActionButton } from "@/components/ui/action-button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  setServerFormErrors,
  useFormErrors,
} from "@/components/ui/form";
import { FullPageSpinner } from "@/components/ui/full-page-spinner";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";
import { useTranslation } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Cookie, KeyRound, Plus, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useTRPC } from "@karakeep/shared-react/trpc";
import {
  zNewDomainCredentialSchema,
  ZDomainCredential,
} from "@karakeep/shared/types/domainCredentials";

import ActionConfirmingDialog from "../ui/action-confirming-dialog";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import {
  StackedLabel,
  stackedTable,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { RowActionsMenu } from "./RowActions";
import { SettingsPage, SettingsSection } from "./SettingsPage";

function useCredentialFormErrors() {
  const { t } = useTranslation();
  return useFormErrors({
    domain: t("settings.domain_credentials.domain_error"),
    name: t("settings.domain_credentials.name_error"),
    value: t("settings.domain_credentials.value_error"),
  });
}

function AddCredentialDialog() {
  const api = useTRPC();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);

  const form = useForm<z.infer<typeof zNewDomainCredentialSchema>>({
    resolver: zodResolver(
      zNewDomainCredentialSchema,
      useCredentialFormErrors(),
    ),
    defaultValues: { domain: "", type: "cookie", name: "", value: "" },
  });

  React.useEffect(() => {
    if (open) {
      form.reset();
    }
  }, [open]);

  const { mutate: create, isPending } = useMutation(
    api.domainCredentials.create.mutationOptions({
      onSuccess: () => {
        toast({ description: t("settings.domain_credentials.added") });
        queryClient.invalidateQueries(api.domainCredentials.list.pathFilter());
        setOpen(false);
      },
      onError: (e) => {
        if (!setServerFormErrors(form, e)) {
          toast({ variant: "destructive", description: e.message });
        }
      },
    }),
  );
  const onSubmit = form.handleSubmit((value) => create(value));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          {t("settings.domain_credentials.add")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("settings.domain_credentials.add")}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Form {...form}>
            <form
              noValidate
              className="flex flex-col gap-3"
              onSubmit={onSubmit}
            >
              <FormField
                control={form.control}
                name="domain"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("settings.domain_credentials.domain")}
                    </FormLabel>
                    <FormControl>
                      <Input autoFocus placeholder="tiktok.com" {...field} />
                    </FormControl>
                    <FormDescription>
                      {t("settings.domain_credentials.domain_description")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("settings.domain_credentials.type")}
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="cookie">
                          {t("settings.domain_credentials.cookie")}
                        </SelectItem>
                        <SelectItem value="header">
                          {t("settings.domain_credentials.header")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("settings.domain_credentials.name")}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="sessionid"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t("settings.domain_credentials.value")}
                    </FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="off" {...field} />
                    </FormControl>
                    <FormDescription>
                      {t("settings.domain_credentials.value_description")}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t("actions.cancel")}
            </Button>
          </DialogClose>
          <ActionButton
            onClick={onSubmit}
            loading={isPending}
            className="items-center"
          >
            {t("actions.add")}
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReplaceValueDialog({
  credential,
  open,
  setOpen,
}: {
  credential: ZDomainCredential;
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const api = useTRPC();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const schema = zNewDomainCredentialSchema.pick({ value: true });
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema, useCredentialFormErrors()),
    defaultValues: { value: "" },
  });

  React.useEffect(() => {
    if (open) {
      form.reset();
    }
  }, [open]);

  const { mutate: update, isPending } = useMutation(
    api.domainCredentials.update.mutationOptions({
      onSuccess: () => {
        toast({ description: t("settings.domain_credentials.value_updated") });
        queryClient.invalidateQueries(api.domainCredentials.list.pathFilter());
        setOpen(false);
      },
      onError: (e) => {
        if (!setServerFormErrors(form, e)) {
          toast({ variant: "destructive", description: e.message });
        }
      },
    }),
  );
  const onSubmit = form.handleSubmit((v) =>
    update({ id: credential.id, value: v.value }),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("settings.domain_credentials.replace_value")}
          </DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Form {...form}>
            <form noValidate onSubmit={onSubmit}>
              <FormField
                control={form.control}
                name="value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {credential.domain} · {credential.name}
                    </FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="off" autoFocus {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              {t("actions.cancel")}
            </Button>
          </DialogClose>
          <ActionButton
            onClick={onSubmit}
            loading={isPending}
            className="items-center"
          >
            {t("actions.save")}
          </ActionButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CredentialRow({ credential }: { credential: ZDomainCredential }) {
  const api = useTRPC();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [replaceOpen, setReplaceOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const { mutate: remove, isPending: isDeleting } = useMutation(
    api.domainCredentials.delete.mutationOptions({
      onSuccess: () => {
        toast({ description: t("settings.domain_credentials.deleted") });
        queryClient.invalidateQueries(api.domainCredentials.list.pathFilter());
      },
      onError: (e) => {
        toast({ variant: "destructive", description: e.message });
      },
    }),
  );

  return (
    <TableRow className={stackedTable.row}>
      <TableCell className={cn(stackedTable.primaryCell, "break-all")}>
        {credential.domain}
      </TableCell>
      <TableCell className={stackedTable.cell}>
        <StackedLabel>{t("settings.domain_credentials.type")}</StackedLabel>
        {t(`settings.domain_credentials.${credential.type}`)}
      </TableCell>
      <TableCell className={cn(stackedTable.cell, "break-all")}>
        <StackedLabel>{t("settings.domain_credentials.name")}</StackedLabel>
        {credential.name}
      </TableCell>
      <TableCell className={stackedTable.actionsCell}>
        <div className="flex items-center gap-1">
          <ReplaceValueDialog
            credential={credential}
            open={replaceOpen}
            setOpen={setReplaceOpen}
          />
          <ActionConfirmingDialog
            open={deleteOpen}
            setOpen={setDeleteOpen}
            title={t("settings.domain_credentials.delete_title")}
            description={t("settings.domain_credentials.delete_confirmation")}
            actionButton={() => (
              <ActionButton
                loading={isDeleting}
                variant="destructive"
                onClick={() => remove({ id: credential.id })}
                className="items-center"
                type="button"
              >
                <Trash2 className="size-4" />
                {t("actions.delete")}
              </ActionButton>
            )}
          />
          <RowActionsMenu
            label={t("common.actions_for", {
              name: `${credential.domain} ${credential.name}`,
            })}
            items={[
              {
                label: t("settings.domain_credentials.replace_value"),
                icon: <KeyRound className="size-4" />,
                onSelect: () => setReplaceOpen(true),
              },
              {
                label: t("actions.delete"),
                icon: <Trash2 className="size-4" />,
                destructive: true,
                disabled: isDeleting,
                onSelect: () => setDeleteOpen(true),
              },
            ]}
          />
        </div>
      </TableCell>
    </TableRow>
  );
}

export default function DomainCredentialSettings() {
  const api = useTRPC();
  const { t } = useTranslation();
  const { data, isLoading } = useQuery(
    api.domainCredentials.list.queryOptions(),
  );
  const isEmpty = data?.credentials.length === 0;
  return (
    <SettingsPage
      title={t("settings.domain_credentials.title")}
      description={t("settings.domain_credentials.description")}
      action={isEmpty ? undefined : <AddCredentialDialog />}
    >
      {isLoading && <FullPageSpinner />}
      {isEmpty && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Cookie />
            </EmptyMedia>
            <EmptyTitle>{t("settings.domain_credentials.empty")}</EmptyTitle>
            <EmptyDescription>
              {t("settings.domain_credentials.empty_description")}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <AddCredentialDialog />
          </EmptyContent>
        </Empty>
      )}
      {data && data.credentials.length > 0 && (
        <SettingsSection>
          <Table inCard className={cn(stackedTable.table, "sm:table-auto")}>
            <TableHeader className={stackedTable.header}>
              <TableRow>
                <TableHead>{t("settings.domain_credentials.domain")}</TableHead>
                <TableHead>{t("settings.domain_credentials.type")}</TableHead>
                <TableHead>{t("settings.domain_credentials.name")}</TableHead>
                <TableHead>
                  <span className="sr-only">{t("common.actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className={stackedTable.body}>
              {data.credentials.map((credential) => (
                <CredentialRow key={credential.id} credential={credential} />
              ))}
            </TableBody>
          </Table>
        </SettingsSection>
      )}
    </SettingsPage>
  );
}
