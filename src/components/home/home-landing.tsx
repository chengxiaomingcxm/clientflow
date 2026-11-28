"use client";

import Link from "next/link";

import { useLocale } from "@/components/i18n/locale-provider";
import { LocaleToggle } from "@/components/i18n/locale-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** 公开首页客户端视图，支持一键中英切换与零门槛体验入口。 */
export function HomeLanding() {
  const { messages } = useLocale();

  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-2xl space-y-8">
        <header className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
              {messages.home.eyebrow}
            </p>
            <LocaleToggle />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">ClientFlow</h1>
          <p className="text-base leading-7 text-muted-foreground">{messages.home.subtitle}</p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/demo" className={buttonVariants()}>
              {messages.common.tryLiveDemo}
            </Link>
            <Link href="/login" className={buttonVariants({ variant: "outline" })}>
              {messages.common.signIn}
            </Link>
            <Link href="/register" className={buttonVariants({ variant: "ghost" })}>
              {messages.common.createAccount}
            </Link>
          </div>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{messages.home.cardTitle}</h2>
            </CardTitle>
            <CardDescription>{messages.home.cardDescription}</CardDescription>
          </CardHeader>

          <CardContent>
            <ul className="space-y-2">
              {messages.home.highlights.map((item) => (
                <li key={item} className="flex gap-2">
                  <span aria-hidden="true" className="text-muted-foreground">
                    &bull;
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
