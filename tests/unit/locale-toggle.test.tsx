import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { DemoWorkspace } from "@/components/demo/demo-workspace";
import { HomeLanding } from "@/components/home/home-landing";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { LOCALE_STORAGE_KEY } from "@/lib/i18n/messages";

describe("bilingual UI toggle (EN / 中文)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("switches the landing page between English and Simplified Chinese and persists preference", () => {
    render(
      <LocaleProvider>
        <HomeLanding />
      </LocaleProvider>,
    );

    expect(screen.getByRole("link", { name: "Try live demo" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Switch language to Simplified Chinese/i }));

    expect(screen.getByRole("link", { name: "在线体验 Demo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "打通从客户线索到营收看板的完整闭环",
    );
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("zh");

    fireEvent.click(screen.getByRole("button", { name: /Switch language to English/i }));
    expect(screen.getByRole("link", { name: "Try live demo" })).toBeInTheDocument();
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
  });

  it("switches DemoWorkspace tabs, metrics, and AI Intake UI to Simplified Chinese", () => {
    render(
      <LocaleProvider>
        <DemoWorkspace />
      </LocaleProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Switch language to Simplified Chinese/i }));

    expect(screen.getByText("交互式演示模式")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "仪表盘" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "AI 需求立项" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "AI 需求立项工作台" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /配置 API Key/i })).toBeInTheDocument();
  });
});
