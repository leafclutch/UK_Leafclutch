import { LoadingRecordEditor } from "@/components/shared/page-skeleton"

export default function ServiceEditorLoading() {
  return (
    <LoadingRecordEditor
      title="Service"
      description="Edit the service name, description, category and icon."
      groups={2}
    />
  )
}
