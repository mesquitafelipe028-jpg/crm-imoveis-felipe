import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface CloseFollowUpsDialogProps {
  open: boolean;
  leadName: string;
  targetStage: string;
  submitting?: boolean;
  onKeepActive: () => void;
  onCloseFollowUps: () => void;
}

export function CloseFollowUpsDialog({
  open,
  leadName,
  targetStage,
  submitting = false,
  onKeepActive,
  onCloseFollowUps,
}: CloseFollowUpsDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent className="bg-card">
        <AlertDialogHeader>
          <AlertDialogTitle>Encerrar follow-up ativo?</AlertDialogTitle>
          <AlertDialogDescription>
            {leadName} foi marcado como <strong>{targetStage}</strong> e possui um
            acompanhamento de follow-up em aberto. Deseja encerrar esse acompanhamento?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting} onClick={onKeepActive}>
            Manter ativo
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={submitting}
            onClick={(e) => {
              e.preventDefault();
              onCloseFollowUps();
            }}
            className="bg-primary text-primary-foreground hover:opacity-95"
          >
            {submitting ? "Encerrando..." : "Encerrar acompanhamento"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}