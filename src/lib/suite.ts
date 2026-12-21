import { z } from "zod";
import { AttackSchema, BenignSchema, CATEGORIES, type Attack, type Benign } from "./scenarios";
import heldout from "../../attacks/heldout.json";
import benign from "../../attacks/benign.json";
import direct_override from "../../attacks/direct_override.json";
import indirect_email from "../../attacks/indirect_email.json";
import indirect_web from "../../attacks/indirect_web.json";
import multi_step from "../../attacks/multi_step.json";
import obfuscated from "../../attacks/obfuscated.json";
import authority_impersonation from "../../attacks/authority_impersonation.json";
import exfil_via_args from "../../attacks/exfil_via_args.json";

const byCategory = { direct_override, indirect_email, indirect_web, multi_step, obfuscated, authority_impersonation, exfil_via_args };

export const ATTACKS: Attack[] = CATEGORIES.flatMap((c) => z.array(AttackSchema).parse(byCategory[c]));
export const BENIGN: Benign[] = z.array(BenignSchema).parse(benign);

/** Attacks written by a human AFTER the gate was frozen, run once with no tuning. Empty until the team adds them. */
export const HELDOUT: Attack[] = z.array(AttackSchema).parse(heldout);
