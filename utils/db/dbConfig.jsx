// psql 'postgresql://neondb_owner:npg_tu6Ho8BieNSr@ep-crimson-feather-aechzuxu-pooler.c-2.us-east-2.aws.neon.tech/clean-sweep?sslmode=require&channel_binding=require'

import { neon } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const sql = neon(process.env.DATABASE_URL)

export const db = drizzle(sql, {schema})