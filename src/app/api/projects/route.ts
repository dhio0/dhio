import type { NextRequest } from "next/server";
import { listProjects } from "@/lib/repo";

// GET /api/projects?category=project&stack=python  (both filters optional, case-insensitive)
// category: project (tools I built), lab (home-lab practice) or ctf (challenges I authored)
export async function GET(req: NextRequest) {
  const stack = req.nextUrl.searchParams.get("stack")?.toLowerCase();
  const category = req.nextUrl.searchParams.get("category")?.toLowerCase();
  let projects = await listProjects();
  if (category) projects = projects.filter((p) => p.category === category);
  if (stack) projects = projects.filter((p) => p.stack.some((s) => s.toLowerCase() === stack));
  return Response.json({ count: projects.length, data: projects });
}
