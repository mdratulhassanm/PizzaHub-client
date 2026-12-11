import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const baseUrl =
      process.env.API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://127.0.0.1:5000";

    const url = new URL(
      `${baseUrl.replace(/\/+$/, "")}/api/menu`
    );

    if (url.hostname === "localhost") {
      url.hostname = "127.0.0.1";
    }

    url.search = request.nextUrl.search;

    const response = await fetch(url.toString(), {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
    });

    const data = await response.json();

    return NextResponse.json(data, {
      status: response.status,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Menu API proxy error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to connect to the PizzaHub backend.",
        data: [],
      },
      { status: 502 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const baseUrl = (
      process.env.API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://127.0.0.1:5000"
    ).replace(/\/+$/, "");

    const url = new URL("/api/menu", baseUrl);

    if (url.hostname === "localhost") {
      url.hostname = "127.0.0.1";
    }

    if (url.origin === request.nextUrl.origin) {
      throw new Error(
        "API_URL points to the frontend instead of backend."
      );
    }

    const headers = new Headers({
      Accept: "application/json"
    });

    const token = request.headers.get("authorization");
    const cookie = request.headers.get("cookie");

    if (token) {
      headers.set("Authorization", token);
    }

    if (cookie) {
      headers.set("Cookie", cookie);
    }

    const response = await fetch(url.toString(), {
      method: "POST",
      headers,
      body: await request.formData(),
      cache: "no-store",
      signal: AbortSignal.timeout(30000)
    });

    const contentType =
      response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Backend returned HTTP " +
            response.status +
            ". Check backend URL and access settings."
        },
        {
          status: response.ok ? 502 : response.status
        }
      );
    }

    return new NextResponse(
      await response.text(),
      {
        status: response.status,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store"
        }
      }
    );

  } catch (error) {
    console.error("Vendor menu upload proxy error:", error);

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to upload menu item. Check backend configuration."
      },
      { status: 502 }
    );
  }
}
