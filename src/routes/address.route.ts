import { Router } from "express";
import {verifyToken} from "../routes/pendingUsers.routes"
import { AddressController } from "../controller/address.controller";

const router = Router()

router.post('/address',verifyToken,AddressController.addAddress)
router.get('/address',verifyToken,AddressController.getAddress)
router.patch('/address/:id',verifyToken,AddressController.updateAddress)
export const addressRouter = router
