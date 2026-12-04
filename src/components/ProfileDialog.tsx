import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  brokerProfileSchema,
  deleteBrokerAvatar,
  getBrokerInitials,
  saveBrokerProfile,
  uploadBrokerAvatar,
  type BrokerProfile,
} from "@/lib/crm-profile";

interface ProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  profile: BrokerProfile;
  onSaved: (updated: BrokerProfile) => void;
}

export function ProfileDialog({
  open,
  onOpenChange,
  userId,
  profile,
  onSaved,
}: ProfileDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [nome, setNome] = useState(profile.nome);
  const [creci, setCreci] = useState(profile.creci);
  const [fotoPath, setFotoPath] = useState<string | null>(profile.fotoPath);
  const [previewUrl, setPreviewUrl] = useState<string | null>(profile.fotoUrl);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setNome(profile.nome);
    setCreci(profile.creci);
    setFotoPath(profile.fotoPath);
    setPreviewUrl(profile.fotoUrl);
    setErrorMsg(null);
  }, [open, profile]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg(null);
    setUploading(true);
    try {
      const nextPath = await uploadBrokerAvatar(userId, file, fotoPath);
      const updated = await saveBrokerProfile(userId, {
        nome,
        creci,
        fotoPath: nextPath,
      });
      setFotoPath(updated.fotoPath);
      setPreviewUrl(updated.fotoUrl);
      onSaved(updated);
      toast.success("Foto atualizada.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível enviar a foto.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  async function handleRemovePhoto() {
    if (!fotoPath) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      await deleteBrokerAvatar(fotoPath);
      const updated = await saveBrokerProfile(userId, {
        nome,
        creci,
        fotoPath: null,
      });
      setFotoPath(null);
      setPreviewUrl(null);
      onSaved(updated);
      toast.success("Foto removida.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível remover a foto.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = brokerProfileSchema.safeParse({ nome, creci });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Verifique os dados informados.");
      return;
    }

    setSaving(true);
    try {
      const updated = await saveBrokerProfile(userId, {
        nome: parsed.data.nome,
        creci: parsed.data.creci,
        fotoPath,
      });
      onSaved(updated);
      toast.success("Perfil salvo.");
      onOpenChange(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível salvar seu perfil.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  const initials = getBrokerInitials(nome);
  const busy = uploading || saving;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Meu perfil</DialogTitle>
          <DialogDescription>
            Esses dados aparecem no topo do seu Painel.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col items-center gap-3">
            <div className="relative size-24 overflow-hidden rounded-full border-2 border-gold/75 bg-primary/10">
              {previewUrl ? (
                <img src={previewUrl} alt="Foto do corretor" className="size-full object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center font-display text-2xl font-bold text-primary">
                  {initials}
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Selecionar foto de perfil"
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-11 gap-1.5 rounded-xl px-3 text-sm"
              >
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Camera className="size-4" />
                )}
                {previewUrl ? "Trocar foto" : "Escolher foto"}
              </Button>

              {previewUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={handleRemovePhoto}
                  className="min-h-11 gap-1.5 rounded-xl px-3 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                  Remover
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="broker-nome" className="text-sm font-medium text-foreground">
              Nome
            </label>
            <input
              id="broker-nome"
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              maxLength={120}
              placeholder="Seu nome completo"
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-gold focus:ring-2 focus:ring-gold/25 sm:text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="broker-creci" className="text-sm font-medium text-foreground">
              CRECI (opcional)
            </label>
            <input
              id="broker-creci"
              type="text"
              value={creci}
              onChange={(e) => setCreci(e.target.value)}
              maxLength={30}
              placeholder="Ex.: 12345-F"
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none focus:border-gold focus:ring-2 focus:ring-gold/25 sm:text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Se deixar em branco, não aparece no painel.
            </p>
          </div>

          {errorMsg && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {errorMsg}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onOpenChange(false)}
              className="min-h-11 rounded-xl"
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={busy} className="min-h-11 gap-2 rounded-xl">
              {saving && <Loader2 className="size-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}