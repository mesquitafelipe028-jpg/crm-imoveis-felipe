import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const AVATAR_BUCKET = "avatars";
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export interface BrokerProfile {
  id: string;
  nome: string;
  creci: string;
  fotoPath: string | null;
  fotoUrl: string | null;
  updatedAt: string | null;
}

export const brokerProfileSchema = z.object({
  nome: z
    .string()
    .trim()
    .max(120, "O nome pode ter no máximo 120 caracteres."),
  creci: z
    .string()
    .trim()
    .max(30, "O CRECI pode ter no máximo 30 caracteres."),
});

export function formatCreciDisplay(creci: string): string | null {
  const trimmed = creci.trim();
  if (!trimmed) return null;
  if (/^creci\b/i.test(trimmed)) return trimmed;
  return `CRECI ${trimmed}`;
}

export function getBrokerInitials(nome: string): string {
  const parts = nome
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CR";
  if (parts.length === 1) return (parts[0] ?? "").slice(0, 2).toUpperCase();
  const first = parts[0]?.[0] ?? "";
  const last = parts[parts.length - 1]?.[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

export async function fetchBrokerProfile(userId: string): Promise<BrokerProfile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, nome, creci, foto_path, updated_at")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Não foi possível carregar seu perfil.");
  }

  const fotoPath = data?.foto_path ?? null;
  let fotoUrl: string | null = null;

  if (fotoPath) {
    const { data: signed } = await supabase.storage
      .from(AVATAR_BUCKET)
      .createSignedUrl(fotoPath, 3600);
    fotoUrl = signed?.signedUrl ?? null;
  }

  return {
    id: userId,
    nome: data?.nome ?? "",
    creci: data?.creci ?? "",
    fotoPath,
    fotoUrl,
    updatedAt: data?.updated_at ?? null,
  };
}

export function profileQueryOptions(userId: string) {
  return queryOptions({
    queryKey: ["crm", "profile", userId] as const,
    queryFn: () => fetchBrokerProfile(userId),
    staleTime: 1000 * 60 * 5,
  });
}

export async function saveBrokerProfile(
  userId: string,
  input: { nome: string; creci: string; fotoPath: string | null },
): Promise<BrokerProfile> {
  const parsed = brokerProfileSchema.safeParse({
    nome: input.nome,
    creci: input.creci,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Dados do perfil inválidos.");
  }

  const { error } = await supabase.from("profiles").upsert(
    {
      id: userId,
      nome: parsed.data.nome,
      creci: parsed.data.creci,
      foto_path: input.fotoPath,
    },
    { onConflict: "id" },
  );

  if (error) {
    throw new Error("Não foi possível salvar seu perfil. Tente novamente.");
  }

  return fetchBrokerProfile(userId);
}

export async function uploadBrokerAvatar(
  userId: string,
  file: File,
  previousPath: string | null,
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Escolha um arquivo de imagem (JPG, PNG ou WebP).");
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error("A foto deve ter no máximo 5 MB.");
  }

  const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const ext = /^[a-z0-9]{1,5}$/.test(rawExt) ? rawExt : "jpg";
  const nextPath = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(nextPath, file, { contentType: file.type, upsert: false });

  if (error) {
    throw new Error("Não foi possível enviar a foto. Tente novamente.");
  }

  if (previousPath && previousPath !== nextPath) {
    await supabase.storage.from(AVATAR_BUCKET).remove([previousPath]);
  }

  return nextPath;
}

export async function deleteBrokerAvatar(path: string): Promise<void> {
  const { error } = await supabase.storage.from(AVATAR_BUCKET).remove([path]);
  if (error) {
    throw new Error("Não foi possível remover a foto.");
  }
}