export type FileDropzoneRejection = {
  file: File
  reason: "invalid-type" | "too-large" | "too-many-files"
}

function acceptsFile(file: File, types: string[]) {
  const name = file.name.toLowerCase()
  const mime = file.type.toLowerCase()
  if (!mime && types.every((type) => !type.startsWith("."))) return true
  return types.length === 0 || types.some((type) => {
    if (type.startsWith(".")) return name.endsWith(type)
    if (type.endsWith("/*")) return mime.startsWith(type.slice(0, -1))
    return mime === type
  })
}

export function validateDropzoneFiles(
  files: readonly File[] | FileList,
  { accept, multiple, maxFiles, maxBytes }: {
    accept?: string
    multiple: boolean
    maxFiles?: number
    maxBytes?: number
  },
) {
  const types = (accept ?? "").toLowerCase().split(",").map((type) => type.trim()).filter(Boolean)
  const limit = Math.min(multiple ? Infinity : 1, maxFiles ?? Infinity)
  const selected: File[] = []
  const rejected: FileDropzoneRejection[] = []

  for (const file of Array.from(files)) {
    if (!acceptsFile(file, types)) rejected.push({ file, reason: "invalid-type" })
    else if (maxBytes !== undefined && file.size > maxBytes) rejected.push({ file, reason: "too-large" })
    else if (selected.length >= limit) rejected.push({ file, reason: "too-many-files" })
    else selected.push(file)
  }
  return { selected, rejected }
}
