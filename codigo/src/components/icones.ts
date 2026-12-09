import { createElement, type SVGProps } from "react";
// Mapa dos ícones usados pelo catálogo (gerado a partir de perguntas.ts e ETAPAS).
import { Activity, Archive, AtSign, BadgeDollarSign, Banknote, BatteryCharging, Bot, Briefcase, Building, Building2, CalendarCheck, CalendarClock, CircleAlert, ClipboardCheck, ClipboardList, Cloud, Coins, Cpu, DatabaseBackup, DoorClosed, Download, FileKey, FileLock, FileLock2, Filter, FlaskConical, FolderLock, FolderTree, Globe, GraduationCap, Handshake, HardDrive, History, House, IdCard, KeyRound, Laptop, LayoutDashboard, LifeBuoy, ListChecks, Lock, Mail, MailCheck, Map, MapPin, Megaphone, Monitor, Network, PackageX, Presentation, Radar, RefreshCw, Repeat, Route, Router, ScanSearch, ScrollText, SearchCheck, Server, Share2, Shield, ShieldCheck, ShieldOff, Siren, Smartphone, Target, Trash2, TrendingUp, User, UserCheck, UserCog, UserMinus, UserRoundCheck, Users, UsersRound, Vault, Wallet, Wifi, Wrench, HelpCircle, type LucideIcon } from "lucide-react";

const ICONES: Record<string, LucideIcon> = { Activity, Archive, AtSign, BadgeDollarSign, Banknote, BatteryCharging, Bot, Briefcase, Building, Building2, CalendarCheck, CalendarClock, CircleAlert, ClipboardCheck, ClipboardList, Cloud, Coins, Cpu, DatabaseBackup, DoorClosed, Download, FileKey, FileLock, FileLock2, Filter, FlaskConical, FolderLock, FolderTree, Globe, GraduationCap, Handshake, HardDrive, History, House, IdCard, KeyRound, Laptop, LayoutDashboard, LifeBuoy, ListChecks, Lock, Mail, MailCheck, Map, MapPin, Megaphone, Monitor, Network, PackageX, Presentation, Radar, RefreshCw, Repeat, Route, Router, ScanSearch, ScrollText, SearchCheck, Server, Share2, Shield, ShieldCheck, ShieldOff, Siren, Smartphone, Target, Trash2, TrendingUp, User, UserCheck, UserCog, UserMinus, UserRoundCheck, Users, UsersRound, Vault, Wallet, Wifi, Wrench };

export const icone = (nome?: string | null): LucideIcon => (nome && ICONES[nome]) || HelpCircle;

/** Renderiza o ícone pelo nome do catálogo (evita criar componente durante o render). */
export function IconeNome({ nome, ...p }: { nome?: string | null } & SVGProps<SVGSVGElement>) {
  return createElement(icone(nome), p);
}
