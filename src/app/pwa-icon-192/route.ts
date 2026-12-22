import {createElement} from "react";
import {ImageResponse} from "next/og";
import {BrandAppIcon} from "@/components/brand-app-icon";
export function GET(){return new ImageResponse(createElement(BrandAppIcon),{width:192,height:192});}
