import { handlePedidoHttp } from "../../server/whatsapp/pedidoHttp.js";
export const config = { api: { bodyParser: false } };
export const maxDuration = 30;
export default handlePedidoHttp;
