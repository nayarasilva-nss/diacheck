"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { enviarArquivo } from "@/lib/upload-client";
import { enderecoDoArquivo } from "@/lib/arquivos";
import { setChecklistItemStatus } from "@/lib/actions/checklist";
import type { CompletionStatus } from "@/lib/data/checklists";
import { guessSetorFromText } from "@/lib/anomaly-constants";

type Status = "conforme" | "nao-conforme" | "nao-se-aplica";

type Item = {
  id: number;
  label: string;
  requiresPhoto: boolean;
  requiresShiftLog: boolean;
  requiresRequisicao: boolean;
  requiresContagem?: boolean;
  status: CompletionStatus;
  justification: string | null;
  photoUrl: string | null;
};

const STATUS_CLASS: Record<CompletionStatus, string> = {
  conforme: "status-conforme",
  "nao-conforme": "status-nao-conforme",
  "nao-se-aplica": "status-nao-se-aplica",
  pending: "",
};

const MAX_PHOTO_DIMENSION = 1600;
const PHOTO_QUALITY = 0.75;

// Evidence photos come straight off phone cameras (often 3-4 MB each), and
// storage quota is limited — resize/recompress to JPEG client-side before
// upload. Falls back to the original file on any decode error (e.g. a HEIC
// variant the browser can't rasterize) so a photo never fails to submit
// just because compression didn't work.
async function compressPhoto(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_PHOTO_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", PHOTO_QUALITY),
    );
    if (!blob || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.\w+$/, "");
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

const STATUS_MARKER: Record<CompletionStatus, string> = {
  conforme: "✓",
  "nao-conforme": "!",
  "nao-se-aplica": "",
  pending: "",
};

export function ChecklistItemRow({
  item,
  checklistTypeId,
  checklistTypeName,
  organizationId,
  locked,
}: {
  item: Item;
  checklistTypeId: number;
  checklistTypeName: string;
  // Isola o arquivo no Blob por empresa — ver app/api/upload/route.ts,
  // que valida esse prefixo contra a empresa do usuário autenticado.
  organizationId: number;
  // Pré-requisitos do checklist ainda não cumpridos — os botões ficam
  // desabilitados; o servidor recusaria de qualquer forma (ver
  // setChecklistItemStatus), isso só evita o usuário tentar à toa.
  locked?: boolean;
}) {
  const [pendingStatus, setPendingStatus] = useState<Status | null>(null);
  const [justification, setJustification] = useState(item.justification ?? "");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openForm(status: Status) {
    setJustification(status === "nao-conforme" ? (item.justification ?? "") : "");
    setPhotoFile(null);
    setError(null);
    setPendingStatus(status);
  }

  function handleStatusClick(status: Status) {
    setError(null);
    // Tocar de novo no que já está marcado desfaz (volta a ficar em branco);
    // no "Não conforme" abre a edição da justificativa.
    if (item.status === status) {
      if (status === "nao-conforme") openForm(status);
      else submit("pending", "", null);
      return;
    }
    // N/A não pede foto (o servidor também dispensa).
    if ((item.requiresPhoto && status !== "nao-se-aplica") || status === "nao-conforme") {
      openForm(status);
      return;
    }
    submit(status, "", null);
  }

  function submit(status: Status | "pending", justificationValue: string, photoUrl: string | null) {
    const fd = new FormData();
    fd.set("itemId", String(item.id));
    fd.set("checklistTypeId", String(checklistTypeId));
    fd.set("status", status);
    if (justificationValue) fd.set("justification", justificationValue);
    if (photoUrl) fd.set("photoUrl", photoUrl);
    startTransition(async () => {
      const result = await setChecklistItemStatus(undefined, fd);
      if (result?.error) {
        setError(result.error);
      } else {
        setPendingStatus(null);
        setError(null);
      }
    });
  }

  async function handleSubmitForm(event: React.FormEvent) {
    event.preventDefault();
    if (!pendingStatus) return;

    if (pendingStatus === "nao-conforme" && !justification.trim()) {
      setError("Justificativa é obrigatória");
      return;
    }

    let photoUrl: string | null = item.photoUrl;
    if (item.requiresPhoto && pendingStatus !== "nao-se-aplica") {
      if (!photoFile) {
        setError("Essa tarefa exige uma foto de evidência");
        return;
      }
      setUploading(true);
      setError(null);
      try {
        const compressed = await compressPhoto(photoFile);
        if (compressed.size > 10 * 1024 * 1024) {
          setUploading(false);
          setError("Essa foto tem mais de 10MB mesmo depois de compactada — tente uma foto com menos resolução.");
          return;
        }
        photoUrl = await enviarArquivo(
          `org-${organizationId}/evidencias/${checklistTypeId}-${item.id}-${Date.now()}-${compressed.name}`,
          compressed,
        );
      } catch (err) {
        setUploading(false);
        console.error("Falha ao enviar foto de evidência:", err);
        const detail = err instanceof Error ? err.message : "";
        const amigavel = detail.includes("Não autenticado")
          ? "Sua sessão expirou — atualize a página e tente de novo."
          : detail.includes("exceeds")
            ? "A foto é grande demais pra esse limite."
            : detail || "Verifique sua conexão e tente de novo.";
        setError(`Falha ao enviar a foto: ${amigavel}`);
        return;
      }
      setUploading(false);
    }

    submit(pendingStatus, justification, photoUrl);
  }

  const busy = isPending || uploading || locked;

  return (
    <div className={`checklist-item ${STATUS_CLASS[item.status]}`}>
      <div className="item-marker-row">
        <span className={`item-marker ${item.status}`}>{STATUS_MARKER[item.status]}</span>
        <span className="item-text">{item.label}</span>
        {item.requiresPhoto && <span className="requires-photo-badge">Foto obrigatória</span>}
        {item.requiresShiftLog && <span className="requires-photo-badge">Exige diário de bordo enviado</span>}
        {item.requiresRequisicao && <span className="requires-photo-badge">Exige requisição de insumos enviada</span>}
        {item.requiresContagem && (
          <Link href="/contagem" className="requires-photo-badge">Exige a contagem do estoque da semana no ERP</Link>
        )}
      </div>

      <div className="item-button-row">
        <button
          type="button"
          className={`btn-status btn-status-conforme ${item.status === "conforme" ? "active" : ""}`}
          aria-pressed={item.status === "conforme"}
          onClick={() => handleStatusClick("conforme")}
          disabled={busy}
        >
          Conforme
        </button>
        <button
          type="button"
          className={`btn-status btn-status-nao-conforme ${item.status === "nao-conforme" ? "active" : ""}`}
          aria-pressed={item.status === "nao-conforme"}
          onClick={() => handleStatusClick("nao-conforme")}
          disabled={busy}
        >
          Não conforme
        </button>
        <button
          type="button"
          className={`btn-status btn-status-nao-se-aplica ${item.status === "nao-se-aplica" ? "active" : ""}`}
          aria-pressed={item.status === "nao-se-aplica"}
          title="Não se aplica a mim hoje"
          onClick={() => handleStatusClick("nao-se-aplica")}
          disabled={busy}
        >
          N/A
        </button>
      </div>

      {pendingStatus && (
        <form className="justification-form" onSubmit={handleSubmitForm}>
          {pendingStatus === "nao-conforme" && (
            <textarea
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="Motivo da não conformidade"
              required
            />
          )}
          {item.requiresPhoto && (
            <input type="file" accept="image/*" capture="environment" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} />
          )}
          {pendingStatus === "nao-conforme" && (
            <div className="anomaly-notice">
              Ao salvar, uma anomalia de <strong>Operacional</strong> será aberta em{" "}
              <strong>{guessSetorFromText(checklistTypeName)}</strong> com este texto.
            </div>
          )}
          {error && <p className="login-error">{error}</p>}
          <div className="justification-form-buttons">
            <button type="button" className="btn-cancel" onClick={() => setPendingStatus(null)}>
              Cancelar
            </button>
            <button className="btn-save" type="submit" disabled={busy}>
              {uploading ? "Enviando foto..." : "Salvar"}
            </button>
          </div>
        </form>
      )}

      {!pendingStatus && error && <p className="login-error">{error}</p>}

      {!pendingStatus && item.status === "nao-conforme" && item.justification && (
        <div className="justification-box">
          <strong>Justificativa:</strong> {item.justification}
        </div>
      )}

      {!pendingStatus && item.photoUrl && (
        <div className="justification-box">
          <strong>Evidência:</strong>{" "}
          <a href={enderecoDoArquivo(item.photoUrl)} target="_blank" rel="noopener noreferrer">
            Ver foto
          </a>
        </div>
      )}
    </div>
  );
}
