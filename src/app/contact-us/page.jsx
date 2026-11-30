"use client";

import { Wrench } from "lucide-react";

export default function ContactPage() {
  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6">
      <div className="flex flex-col items-center justify-center text-center min-h-[60vh]">
        <div className="p-4 bg-yellow-500/20 rounded-full border border-yellow-500/30 mb-6">
          <Wrench className="text-yellow-300" size={32} />
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
          Contact Us
        </h1>
        <p className="text-yellow-300 text-lg">
          Contact Us is disabled for maintenance.
        </p>
      </div>
    </div>
  );
}