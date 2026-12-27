"use client";
import { ArrowRight, Shield, UserCheck, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { LearnMorePopover } from "./LearnMorePopover";

export function Hero() {
  return (
    <section className="pt-20 pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-4xl mx-auto">
          <Badge className="mb-6 bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
            Student prototype
          </Badge>
          <h1 className="text-4xl md:text-6xl font-bold text-slate-900 mb-6 leading-tight">
            Peer Support Under
            <span className="text-emerald-600 block">a Pseudonym</span>
          </h1>
          <p className="text-xl text-slate-600 mb-8 leading-relaxed">
            Whisprr explores how people can talk with peers and counselors
            without giving a name. It is a student project, not a live
            counselling service.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/register">
              <Button
                size="lg"
                className="bg-emerald-600 hover:bg-emerald-700 text-lg px-8 py-3"
              >
                Get Started
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
            <LearnMorePopover />
          </div>
          <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm text-slate-500">
            <div className="flex items-center">
              <Shield className="w-4 h-4 mr-2 text-emerald-600" />
              Messages encrypted in storage
            </div>
            <div className="flex items-center">
              <UserCheck className="w-4 h-4 mr-2 text-emerald-600" />
              Counselors approved by an administrator
            </div>
            <div className="flex items-center">
              <Clock className="w-4 h-4 mr-2 text-emerald-600" />
              Messages deleted after 30 days
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
