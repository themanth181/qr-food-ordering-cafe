import { getOrderEvents, listInventory, listOrders } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const encoder = new TextEncoder();
  let closeStream = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const send = () => {
        if (closed) return;
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ orders: listOrders(), stock: listInventory() })}\n\n`,
          ),
        );
      };
      const heartbeat = setInterval(() => {
        if (!closed) controller.enqueue(encoder.encode(": keep-alive\n\n"));
      }, 20_000);
      const onUpdate = () => send();
      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        getOrderEvents().off("orders-updated", onUpdate);
        try {
          controller.close();
        } catch {
          // The client may already have closed the stream.
        }
      };

      closeStream = close;
      getOrderEvents().on("orders-updated", onUpdate);
      request.signal.addEventListener("abort", close, { once: true });
      send();
    },
    cancel() {
      closeStream();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
