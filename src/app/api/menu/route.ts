import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const baseURL = (
      process.env.API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://127.0.0.1:5000"
    ).replace(/\/+$/, "");

    const url = new URL("/api/menu", baseURL);

    if (url.hostname === "localhost") {
      url.hostname = "127.0.0.1";
    }

    if (url.origin === request.nextUrl.origin) {
      throw new Error("Backend URL points to frontend.");
    }

    url.search = request.nextUrl.search;

    const response = await fetch(url.toString(), {
      method: "GET",
      cache: "no-store",
      headers: {
        Accept: "application/json"
      },
      signal: AbortSignal.timeout(15000)
    });

    const result = await response.json();

    const cacheable =
      response.ok &&
      result?.success === true &&
      Array.isArray(result?.data);

    const headers: Record<string, string> = cacheable
      ? {
          "Cache-Control":
            "public, max-age=0, must-revalidate",
          "Vercel-CDN-Cache-Control":
            "public, s-maxage=45, stale-while-revalidate=180"
        }
      : {
          "Cache-Control": "no-store"
        };

    return NextResponse.json(result, {
      status: response.status,
      headers
    });
  } catch (error) {
    console.error("Public menu API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to connect to PizzaHub backend.",
        data: []
      },
      {
        status: 502,
        headers: {
          "Cache-Control": "no-store"
        }
      }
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
