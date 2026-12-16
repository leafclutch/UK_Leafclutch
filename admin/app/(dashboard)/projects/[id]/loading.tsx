import { LoadingRecordEditor } from "@/components/shared/page-skeleton"

export default function ProjectEditorLoading() {
  return (
    <LoadingRecordEditor
      title="Project"
      description="Edit the project brief, service category and media."
      groups={3}
    />
  )
}
