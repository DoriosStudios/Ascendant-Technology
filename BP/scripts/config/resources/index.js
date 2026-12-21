import { registerWorldFluid } from "DoriosLib/registry/index.js";
import "./capsules.js";
import "./capsuleWorldCollection.js";
export * from "./coolants.js";

registerWorldFluid({
    dark_matter: { block: "utilitycraft:dark_matter_liquid", sound: "bucket.empty_water" },
});
