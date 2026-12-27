import { MessageCircle } from "lucide-react";
import { Helplines } from "@/components/safety/Helplines";

export function Footer() {
  return (
    <footer className="bg-slate-900 text-white py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center">
            <MessageCircle className="w-5 h-5 text-white" aria-hidden />
          </div>
          <span className="text-xl font-bold">Whisprr</span>
        </div>
        <p className="text-slate-300">
          A third-year student project. It has no clinical validation.
        </p>
        <p className="text-slate-300">
          <Helplines />
        </p>
      </div>
    </footer>
  );
}
