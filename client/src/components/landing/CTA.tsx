import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CTA() {
  return (
    <section className="py-20 bg-emerald-700">
      <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
          Try the Prototype
        </h2>
        <p className="text-xl text-emerald-50 mb-8">
          Create a test account with a random username. Do not use Whisprr for
          real counselling or in an emergency.
        </p>
        <Button
          size="lg"
          asChild
          className="bg-white text-emerald-700 hover:bg-emerald-50 text-lg px-8 py-3"
        >
          <Link href="/register">
            Create an Account
            <ArrowRight className="ml-2 w-5 h-5" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
