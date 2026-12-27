import {
  Bot,
  CheckCircle,
  Heart,
  Library,
  Lock,
  MessageCircle,
  Users,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const FEATURES = [
  {
    title: "Support Groups",
    icon: Users,
    text: "Join open groups by topic and talk with other members.",
    points: ["Join or leave anytime", "Members can see your username"],
  },
  {
    title: "Private Chats",
    icon: MessageCircle,
    text: "Start a one-to-one chat with a counselor whose account an administrator approved.",
    points: [
      "No identity or background checks",
      "The server deletes messages after 30 days",
    ],
  },
  {
    title: "Crisis Information",
    icon: Heart,
    text: "See Ghana helpline numbers on each page. Leave an alert for the administrators.",
    points: [
      "Missed most crisis messages in our test",
      "Nobody watches alerts all the time",
    ],
  },
  {
    title: "Pseudonymous Accounts",
    icon: Lock,
    text: "Sign up with a username and a password. We do not ask for a name, email address or phone number.",
    points: [
      "Random username available",
      "Your messages can still identify you",
    ],
  },
  {
    title: "Whisprr Bot",
    icon: Bot,
    text: "Chat with an automated program. The chat page tells you if it uses an outside AI service.",
    points: ["Not a counselor", "Whisprr does not store the bot chat"],
  },
  {
    title: "Resource Library",
    icon: Library,
    text: "Read articles and open tools about mental wellness.",
    points: [
      "An administrator approves shared resources",
      "Not medical advice",
    ],
  },
];

export function Features() {
  return (
    <section id="features" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
            What the Prototype Does
          </h2>
          <p className="text-xl text-slate-600 max-w-3xl mx-auto">
            Each card shows a feature and its limits.
          </p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {FEATURES.map(({ title, icon: Icon, text, points }) => (
            <Card key={title} className="border-0 shadow-lg">
              <CardContent className="p-8">
                <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center mb-6">
                  <Icon className="w-6 h-6 text-emerald-600" aria-hidden />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-3">
                  {title}
                </h3>
                <p className="text-slate-600 mb-4">{text}</p>
                <ul className="space-y-2 text-sm text-slate-600">
                  {points.map((point) => (
                    <li key={point} className="flex items-center">
                      <CheckCircle
                        className="w-4 h-4 mr-2 shrink-0 text-emerald-600"
                        aria-hidden
                      />
                      {point}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
