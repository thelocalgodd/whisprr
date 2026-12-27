import { Heart, Lock, Shield, UserCheck } from "lucide-react";
import { Helplines } from "@/components/safety/Helplines";

const TOPICS = [
  {
    title: "Encryption",
    icon: Lock,
    text: "The server encrypts message text before it stores it. This is not end-to-end encryption. The server holds the key and can read messages.",
  },
  {
    title: "Crisis Phrases",
    icon: Heart,
    text: "The server looks for fixed English and Pidgin phrases. It then shows helplines and saves an alert for administrators. In our test with synthetic text, it missed 64 of 90 crisis messages.",
  },
  {
    title: "Counselor Approval",
    icon: UserCheck,
    text: "An administrator reads each application and decides. Whisprr does not check identity, license or background.",
  },
  {
    title: "Moderation",
    icon: Shield,
    text: "Administrators and approved counselors can read messages that a user reports and messages with a crisis phrase. Nobody reads messages before other people see them.",
  },
];

export function Safety() {
  return (
    <section id="safety" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-6">
              Safety and Its Limits
            </h2>
            <div className="space-y-6">
              {TOPICS.map(({ title, icon: Icon, text }) => (
                <div key={title} className="flex items-start space-x-4">
                  <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center flex-shrink-0 mt-1">
                    <Icon className="w-4 h-4 text-emerald-600" aria-hidden />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-2">
                      {title}
                    </h3>
                    <p className="text-slate-600">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-red-50 rounded-2xl p-8 text-center text-slate-900">
            <h3 className="text-2xl font-bold mb-4">If You Are in Danger</h3>
            <p>
              Do not use Whisprr. <Helplines />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
