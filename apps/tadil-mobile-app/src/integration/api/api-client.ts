/* eslint-disable */
/* tslint:disable */
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

import {
  DisplayModelDTO,
  DisplayModelImageDTO,
  DisplayAlterationDTO,
  DisplayOrderDTO,
  CreateOrderDto,
  ConfirmPaymentDto,
  RegisterDeviceDto,
  ConfirmPaymentResultDto,
  ReconcilePendingOrderResultDto,
  RequestPayoutDto,
  LoginDto,
  CompleteProfileDto,
  AuthResponseDto,
  UpdateProfileDto,
  CreateAddressDto,
  UpdateAddressDto,
  DisplayAddressDto,
  DisplayCityDTO,
  DisplayDistrictDTO,
  DisplayBoundaryDTO,
  User,
  ShippingLabelDTO,
  WaybillLinkDTO,
} from "../dtos";
export interface UploadFileDto {
  file: File;
}

import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  HeadersDefaults,
  ResponseType,
} from "axios";
import axios from "axios";

export type QueryParamsType = Record<string | number, any>;

export interface FullRequestParams
  extends Omit<AxiosRequestConfig, "data" | "params" | "url" | "responseType"> {
  /** set parameter to `true` for call `securityWorker` for this request */
  secure?: boolean;
  /** request path */
  path: string;
  /** content type of request body */
  type?: ContentType;
  /** query params */
  query?: QueryParamsType;
  /** format of response (i.e. response.json() -> format: "json") */
  format?: ResponseType;
  /** request body */
  body?: unknown;
}

export type RequestParams = Omit<
  FullRequestParams,
  "body" | "method" | "query" | "path"
>;

export interface ApiConfig<SecurityDataType = unknown>
  extends Omit<AxiosRequestConfig, "data" | "cancelToken"> {
  securityWorker?: (
    securityData: SecurityDataType | null,
  ) => Promise<AxiosRequestConfig | void> | AxiosRequestConfig | void;
  secure?: boolean;
  format?: ResponseType;
}

export enum ContentType {
  Json = "application/json",
  JsonApi = "application/vnd.api+json",
  FormData = "multipart/form-data",
  UrlEncoded = "application/x-www-form-urlencoded",
  Text = "text/plain",
}

export class HttpClient<SecurityDataType = unknown> {
  public instance: AxiosInstance;
  private securityData: SecurityDataType | null = null;
  private securityWorker?: ApiConfig<SecurityDataType>["securityWorker"];
  private secure?: boolean;
  private format?: ResponseType;

  constructor({
    securityWorker,
    secure,
    format,
    ...axiosConfig
  }: ApiConfig<SecurityDataType> = {}) {
    this.instance = axios.create({
      ...axiosConfig,
      baseURL: axiosConfig.baseURL || "",
    });
    this.secure = secure;
    this.format = format;
    this.securityWorker = securityWorker;
  }

  public setSecurityData = (data: SecurityDataType | null) => {
    this.securityData = data;
  };

  protected mergeRequestParams(
    params1: AxiosRequestConfig,
    params2?: AxiosRequestConfig,
  ): AxiosRequestConfig {
    const method = params1.method || (params2 && params2.method);

    return {
      ...this.instance.defaults,
      ...params1,
      ...(params2 || {}),
      headers: {
        ...((method &&
          this.instance.defaults.headers[
            method.toLowerCase() as keyof HeadersDefaults
          ]) ||
          {}),
        ...(params1.headers || {}),
        ...((params2 && params2.headers) || {}),
      },
    };
  }

  protected stringifyFormItem(formItem: unknown) {
    if (typeof formItem === "object" && formItem !== null) {
      return JSON.stringify(formItem);
    } else {
      return `${formItem}`;
    }
  }

  protected createFormData(input: Record<string, unknown>): FormData {
    if (input instanceof FormData) {
      return input;
    }
    return Object.keys(input || {}).reduce((formData, key) => {
      const property = input[key];
      const propertyContent: any[] =
        property instanceof Array ? property : [property];

      for (const formItem of propertyContent) {
        const isFileType = formItem instanceof Blob || formItem instanceof File;
        formData.append(
          key,
          isFileType ? formItem : this.stringifyFormItem(formItem),
        );
      }

      return formData;
    }, new FormData());
  }

  public request = async <T = any, _E = any>({
    secure,
    path,
    type,
    query,
    format,
    body,
    ...params
  }: FullRequestParams): Promise<AxiosResponse<T>> => {
    const secureParams =
      ((typeof secure === "boolean" ? secure : this.secure) &&
        this.securityWorker &&
        (await this.securityWorker(this.securityData))) ||
      {};
    const requestParams = this.mergeRequestParams(params, secureParams);
    const responseFormat = format || this.format || undefined;

    if (
      type === ContentType.FormData &&
      body &&
      body !== null &&
      typeof body === "object"
    ) {
      body = this.createFormData(body as Record<string, unknown>);
    }

    if (
      type === ContentType.Text &&
      body &&
      body !== null &&
      typeof body !== "string"
    ) {
      body = JSON.stringify(body);
    }

    return this.instance.request({
      ...requestParams,
      headers: {
        ...(requestParams.headers || {}),
        ...(type ? { "Content-Type": type } : {}),
      },
      params: query,
      responseType: responseFormat,
      data: body,
      url: path,
    });
  };
}

/**
 * @title tadil-mobile-api
 * @version 1.0
 * @contact
 *
 * tadil-mobile-api
 */
export class Api<
  SecurityDataType extends unknown,
> extends HttpClient<SecurityDataType> {
  api = {
    /**
     * No description
     *
     * @tags Customer
     * @name CustomerControllerConfirmReceipt
     * @request POST:/api/customer/orders/{orderId}/confirm-receipt
     */
    customerControllerConfirmReceipt: (
      orderId: string,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/customer/orders/${orderId}/confirm-receipt`,
        method: "POST",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Customer
     * @name CustomerControllerGetOrders
     * @request GET:/api/customer/orders
     * @secure
     */
    customerControllerGetOrders: (params: RequestParams = {}) =>
      this.request<DisplayOrderDTO[], any>({
        path: `/api/customer/orders`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Customer
     * @name CustomerControllerCreateOrder
     * @request POST:/api/customer/orders
     * @secure
     */
    customerControllerCreateOrder: (
      data: CreateOrderDto,
      params: RequestParams = {},
    ) =>
      this.request<DisplayOrderDTO, any>({
        path: `/api/customer/orders`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * Transportation fee for a cart whose items cost `itemsTotal` SAR
     *
     * @tags Customer
     * @name CustomerControllerGetDeliveryFee
     * @request GET:/api/customer/delivery-fee
     * @secure
     */
    customerControllerGetDeliveryFee: (
      query: { itemsTotal: number },
      params: RequestParams = {},
    ) =>
      this.request<{ deliveryFee: number; freeDeliveryThreshold: number }, any>({
        path: `/api/customer/delivery-fee`,
        method: "GET",
        query: query,
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * Settle a pending order: confirm it if Moyasar holds a paid payment, otherwise drop it.
     *
     * @tags Customer
     * @name CustomerControllerReconcilePendingOrder
     * @request POST:/api/customer/orders/{orderId}/reconcile
     * @secure
     */
    customerControllerReconcilePendingOrder: (
      orderId: string,
      params: RequestParams = {},
    ) =>
      this.request<ReconcilePendingOrderResultDto, any>({
        path: `/api/customer/orders/${orderId}/reconcile`,
        method: "POST",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * Confirm a Moyasar payment and place its order.
     *
     * @tags Customer
     * @name CustomerControllerConfirmPayment
     * @request POST:/api/customer/payments/confirm
     * @secure
     */
    customerControllerConfirmPayment: (
      data: ConfirmPaymentDto,
      params: RequestParams = {},
    ) =>
      this.request<ConfirmPaymentResultDto, any>({
        path: `/api/customer/payments/confirm`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Customer
     * @name CustomerControllerGetModels
     * @request GET:/api/customer/models
     */
    customerControllerGetModels: (
      query?: {
        category?: "all" | "men" | "women" | "kids";
      },
      params: RequestParams = {},
    ) =>
      this.request<DisplayModelDTO[], any>({
        path: `/api/customer/models`,
        method: "GET",
        query: query,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Customer
     * @name CustomerControllerGetModelImages
     * @request GET:/api/customer/models/{id}/images
     */
    customerControllerGetModelImages: (
      id: string,
      params: RequestParams = {},
    ) =>
      this.request<DisplayModelImageDTO[], any>({
        path: `/api/customer/models/${id}/images`,
        method: "GET",
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Customer
     * @name CustomerControllerGetAlterations
     * @request GET:/api/customer/alterations
     */
    customerControllerGetAlterations: (
      query?: {
        sectionId?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<DisplayAlterationDTO[], any>({
        path: `/api/customer/alterations`,
        method: "GET",
        query: query,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Customer
     * @name CustomerControllerUploadFile
     * @request POST:/api/customer/files/upload
     */
    customerControllerUploadFile: (
      data: UploadFileDto,
      params: RequestParams = {},
    ) =>
      this.request<string, any>({
        path: `/api/customer/files/upload`,
        method: "POST",
        body: data,
        type: ContentType.FormData,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Chat
     * @name ChatControllerGetMessages
     * @request GET:/api/chat/{orderId}/{channel}
     */
    chatControllerGetMessages: (
      orderId: string,
      channel: "TAILOR" | "COURIER" | "TAILOR_COURIER",
      params: RequestParams = {},
    ) =>
      this.request<any[], any>({
        path: `/api/chat/${orderId}/${channel}`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Chat
     * @name ChatControllerUploadFile
     * @request POST:/api/chat/upload
     * @secure
     */
    chatControllerUploadFile: (
      data: { file: File },
      params: RequestParams = {},
    ) =>
      this.request<string, any>({
        path: `/api/chat/upload`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.FormData,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Tailor
     * @name TailorControllerGetOrders
     * @request GET:/api/tailor/{id}/orders
     */
    tailorControllerGetOrders: (id: string, params: RequestParams = {}) =>
      this.request<DisplayOrderDTO[], any>({
        path: `/api/tailor/${id}/orders`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Tailor
     * @name TailorControllerAcceptOrder
     * @request POST:/api/tailor/{id}/orders/{orderId}/accept
     */
    tailorControllerAcceptOrder: (
      id: string,
      orderId: string,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/tailor/${id}/orders/${orderId}/accept`,
        method: "POST",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Tailor
     * @name TailorControllerDeclineOrder
     * @request POST:/api/tailor/{id}/orders/{orderId}/decline
     */
    tailorControllerDeclineOrder: (
      id: string,
      orderId: string,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/tailor/${id}/orders/${orderId}/decline`,
        method: "POST",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Tailor
     * @name TailorControllerConfirmReceipt
     * @request POST:/api/tailor/{id}/orders/{orderId}/confirm-receipt
     * @secure
     */
    tailorControllerConfirmReceipt: (
      id: string,
      orderId: string,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/tailor/${id}/orders/${orderId}/confirm-receipt`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Tailor
     * @name TailorControllerMarkReady
     * @request POST:/api/tailor/{id}/orders/{orderId}/mark-ready
     */
    tailorControllerMarkReady: (
      id: string,
      orderId: string,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/tailor/${id}/orders/${orderId}/mark-ready`,
        method: "POST",
        ...params,
      }),

    /**
     * Short-lived link to view and print the order waybill.
     *
     * @tags Tailor
     * @name TailorControllerGetWaybill
     * @request GET:/api/tailor/{id}/orders/{orderId}/waybill
     */
    tailorControllerGetWaybill: (id: string, orderId: string, params: RequestParams = {}) =>
      this.request<WaybillLinkDTO, any>({
        path: `/api/tailor/${id}/orders/${orderId}/waybill`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * Short-lived link to view and print the order waybill.
     *
     * @tags Courier
     * @name CourierControllerGetWaybill
     * @request GET:/api/courier/{id}/orders/{orderId}/waybill
     */
    courierControllerGetWaybill: (id: string, orderId: string, params: RequestParams = {}) =>
      this.request<WaybillLinkDTO, any>({
        path: `/api/courier/${id}/orders/${orderId}/waybill`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Courier
     * @name CourierControllerGetShippingLabel
     * @request GET:/api/courier/{id}/orders/{orderId}/shipping-label
     */
    courierControllerGetShippingLabel: (id: string, orderId: string, params: RequestParams = {}) =>
      this.request<ShippingLabelDTO, any>({
        path: `/api/courier/${id}/orders/${orderId}/shipping-label`,
        method: "GET",
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Courier
     * @name CourierControllerGetOrders
     * @request GET:/api/courier/{id}/orders
     */
    courierControllerGetOrders: (id: string, params: RequestParams = {}) =>
      this.request<DisplayOrderDTO[], any>({
        path: `/api/courier/${id}/orders`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Courier
     * @name CourierControllerAccept
     * @request POST:/api/courier/{id}/orders/{orderId}/accept
     */
    courierControllerAccept: (
      id: string,
      orderId: string,
      query: { isReturn: string },
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/courier/${id}/orders/${orderId}/accept`,
        method: "POST",
        query: query,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Courier
     * @name CourierControllerDecline
     * @request POST:/api/courier/{id}/orders/{orderId}/decline
     */
    courierControllerDecline: (
      id: string,
      orderId: string,
      query: { isReturn: string },
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/courier/${id}/orders/${orderId}/decline`,
        method: "POST",
        query: query,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Courier
     * @name CourierControllerPickup
     * @request POST:/api/courier/{id}/orders/{orderId}/pickup
     */
    courierControllerPickup: (
      id: string,
      orderId: string,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/courier/${id}/orders/${orderId}/pickup`,
        method: "POST",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Courier
     * @name CourierControllerDeliver
     * @request POST:/api/courier/{id}/orders/{orderId}/deliver
     */
    courierControllerDeliver: (
      id: string,
      orderId: string,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/courier/${id}/orders/${orderId}/deliver`,
        method: "POST",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name AuthControllerGetProfile
     * @request GET:/api/auth/me
     * @secure
     */
    authControllerGetProfile: (params: RequestParams = {}) =>
      this.request<User, any>({
        path: `/api/auth/me`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name AuthControllerUpdateProfile
     * @request PUT:/api/auth/me
     * @secure
     */
    authControllerUpdateProfile: (
      data: UpdateProfileDto,
      params: RequestParams = {},
    ) =>
      this.request<User, any>({
        path: `/api/auth/me`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name AuthControllerGetAddresses
     * @request GET:/api/auth/me/addresses
     * @secure
     */
    authControllerGetAddresses: (params: RequestParams = {}) =>
      this.request<DisplayAddressDto[], any>({
        path: `/api/auth/me/addresses`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name AuthControllerAddAddress
     * @request POST:/api/auth/me/addresses
     * @secure
     */
    authControllerAddAddress: (
      data: CreateAddressDto,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/auth/me/addresses`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name AuthControllerUpdateAddress
     * @request PUT:/api/auth/me/addresses/{id}
     * @secure
     */
    authControllerUpdateAddress: (
      id: string,
      data: UpdateAddressDto,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/auth/me/addresses/${id}`,
        method: "PUT",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name AuthControllerDeleteAddress
     * @request DELETE:/api/auth/me/addresses/{id}
     * @secure
     */
    authControllerDeleteAddress: (id: string, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/auth/me/addresses/${id}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * Delete the signed-in account and its personal data.
     *
     * @tags Auth
     * @name AuthControllerDeleteAccount
     * @request DELETE:/api/auth/me
     * @secure
     */
    authControllerDeleteAccount: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/auth/me`,
        method: "DELETE",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name AuthControllerLogout
     * @summary Revoke every session of the current user
     * @request POST:/api/auth/logout
     * @secure
     */
    authControllerLogout: (params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/auth/logout`,
        method: "POST",
        secure: true,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Wallet
     * @name WalletControllerGetDetails
     * @request GET:/api/wallet/{userId}
     * @secure
     */
    walletControllerGetDetails: (userId: string, params: RequestParams = {}) =>
      this.request<any, any>({
        path: `/api/wallet/${userId}`,
        method: "GET",
        secure: true,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Wallet
     * @name WalletControllerRequestPayout
     * @request POST:/api/wallet/{userId}/payout
     * @secure
     */
    walletControllerRequestPayout: (
      userId: string,
      data: RequestPayoutDto,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/wallet/${userId}/payout`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name AuthControllerLogin
     * @request POST:/api/auth/login
     */
    authControllerLogin: (
      data: LoginDto,
      params: RequestParams = {},
    ) =>
      this.request<AuthResponseDto, any>({
        path: `/api/auth/login`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Auth
     * @name AuthControllerCompleteProfile
     * @request PUT:/api/auth/complete-profile
     */
    authControllerCompleteProfile: (data: CompleteProfileDto, params: RequestParams = {}) =>
      this.request<AuthResponseDto, any>({
        path: `/api/auth/complete-profile`,
        method: "PUT",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Locations
     * @name LocationsControllerGetCities
     * @request GET:/api/locations/cities
     */
    locationsControllerGetCities: (
      query?: {
        search?: string;
        regionId?: number;
        servedOnly?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<DisplayCityDTO[], any>({
        path: `/api/locations/cities`,
        method: "GET",
        query: query,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Locations
     * @name LocationsControllerGetMarkets
     * @request GET:/api/locations/markets
     */
    locationsControllerGetMarkets: (
      query?: {
        search?: string;
      },
      params: RequestParams = {},
    ) =>
      this.request<DisplayCityDTO[], any>({
        path: `/api/locations/markets`,
        method: "GET",
        query: query,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Locations
     * @name LocationsControllerGetNearest
     * @request GET:/api/locations/nearest
     */
    locationsControllerGetNearest: (
      query: {
        lat: number;
        lng: number;
      },
      params: RequestParams = {},
    ) =>
      this.request<DisplayCityDTO, any>({
        path: `/api/locations/nearest`,
        method: "GET",
        query: query,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Locations
     * @name LocationsControllerGetCoverage
     * @request GET:/api/locations/cities/{cityId}/coverage
     */
    locationsControllerGetCoverage: (
      cityId: number,
      params: RequestParams = {},
    ) =>
      this.request<DisplayCityDTO, any>({
        path: `/api/locations/cities/${cityId}/coverage`,
        method: "GET",
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Locations
     * @name LocationsControllerJoinWaitlist
     * @request POST:/api/locations/waitlist
     */
    locationsControllerJoinWaitlist: (
      data: { cityId: number; phone?: string },
      params: RequestParams = {},
    ) =>
      this.request<{ ok: true }, any>({
        path: `/api/locations/waitlist`,
        method: "POST",
        body: data,
        type: ContentType.Json,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Locations
     * @name LocationsControllerGetDistricts
     * @request GET:/api/locations/cities/{cityId}/districts
     */
    locationsControllerGetDistricts: (
      cityId: number,
      query?: {
        servedOnly?: boolean;
      },
      params: RequestParams = {},
    ) =>
      this.request<DisplayDistrictDTO[], any>({
        path: `/api/locations/cities/${cityId}/districts`,
        method: "GET",
        query: query,
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Locations
     * @name LocationsControllerGetDistrictBoundary
     * @request GET:/api/locations/districts/{districtId}/boundary
     */
    locationsControllerGetDistrictBoundary: (
      districtId: string,
      params: RequestParams = {},
    ) =>
      this.request<DisplayBoundaryDTO, any>({
        path: `/api/locations/districts/${districtId}/boundary`,
        method: "GET",
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Locations
     * @name LocationsControllerGetCityBoundary
     * @request GET:/api/locations/cities/{cityId}/boundary
     */
    locationsControllerGetCityBoundary: (
      cityId: number,
      params: RequestParams = {},
    ) =>
      this.request<DisplayBoundaryDTO, any>({
        path: `/api/locations/cities/${cityId}/boundary`,
        method: "GET",
        format: "json",
        ...params,
      }),

    /**
     * No description
     *
     * @tags App
     * @name AppControllerGetFileStream
     * @request GET:/api/files/{id}
     */
    appControllerGetFileStream: (id: string, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/files/${id}`,
        method: "GET",
        ...params,
      }),

    /**
     * No description
     *
     * @tags Devices
     * @name DevicesControllerRegister
     * @summary Register this phone for push notifications
     * @request POST:/api/devices
     * @secure
     */
    devicesControllerRegister: (
      data: RegisterDeviceDto,
      params: RequestParams = {},
    ) =>
      this.request<void, any>({
        path: `/api/devices`,
        method: "POST",
        body: data,
        secure: true,
        type: ContentType.Json,
        ...params,
      }),

    /**
     * No description
     *
     * @tags Devices
     * @name DevicesControllerUnregister
     * @summary Stop push notifications to this phone (sign-out)
     * @request DELETE:/api/devices/{token}
     * @secure
     */
    devicesControllerUnregister: (token: string, params: RequestParams = {}) =>
      this.request<void, any>({
        path: `/api/devices/${encodeURIComponent(token)}`,
        method: "DELETE",
        secure: true,
        ...params,
      }),
  };
}
