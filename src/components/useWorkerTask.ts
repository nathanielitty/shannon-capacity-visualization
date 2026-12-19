import { useCallback, useEffect, useRef, useState } from 'react'

type Task<Request, Response> = {
  name: string
  start: () => Worker
  request: Request
  complete: (response: Response) => void
  failed: () => void
}

// Each form owns one task. Closing a dialog, changing routes or cancelling
// terminates computation and invalidates callbacks already in the event queue.
export function useWorkerTask() {
  const active = useRef<Worker | null>(null)
  const [task, setTask] = useState<string | null>(null)
  const stop = useCallback(() => {
    active.current?.terminate()
    active.current = null
  }, [])
  useEffect(() => stop, [stop])

  function cancel() {
    stop()
    setTask(null)
  }

  function run<Request, Response>({
    name,
    start,
    request,
    complete,
    failed,
  }: Task<Request, Response>) {
    if (active.current) return
    try {
      const worker = start()
      active.current = worker
      setTask(name)
      worker.onerror = worker.onmessageerror = () => {
        if (active.current !== worker) return
        cancel()
        failed()
      }
      worker.onmessage = ({ data }: MessageEvent<Response>) => {
        if (active.current !== worker) return
        cancel()
        complete(data)
      }
      worker.postMessage(request)
    } catch {
      cancel()
      failed()
    }
  }
  return { task, run, cancel }
}
