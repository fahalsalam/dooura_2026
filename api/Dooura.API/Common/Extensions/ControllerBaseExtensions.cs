using Microsoft.AspNetCore.Mvc;
using Dooura.API.Common.Models;
using System.Diagnostics;

namespace Dooura.API.Common.Extensions
{
    public static class ControllerBaseExtensions
    {
        public static IActionResult ApiResult<T>(this ControllerBase controller, ApiResponse<T> response)
        {
            // Set TraceId from current activity or HttpContext
            response.TraceId = Activity.Current?.Id ?? controller.HttpContext.TraceIdentifier;

            return response.StatusCode switch
            {
                200 => controller.Ok(response),
                201 => controller.StatusCode(201, response),
                400 => controller.BadRequest(response),
                401 => controller.Unauthorized(response),
                403 => controller.StatusCode(403, response),
                404 => controller.NotFound(response),
                409 => controller.Conflict(response),
                422 => controller.UnprocessableEntity(response),
                500 => controller.StatusCode(500, response),
                _ => controller.StatusCode(response.StatusCode, response)
            };
        }

        public static IActionResult ApiResult(this ControllerBase controller, ApiResponse response)
        {
            // Set TraceId from current activity or HttpContext
            response.TraceId = Activity.Current?.Id ?? controller.HttpContext.TraceIdentifier;

            return response.StatusCode switch
            {
                200 => controller.Ok(response),
                201 => controller.StatusCode(201, response),
                400 => controller.BadRequest(response),
                401 => controller.Unauthorized(response),
                403 => controller.StatusCode(403, response),
                404 => controller.NotFound(response),
                409 => controller.Conflict(response),
                422 => controller.UnprocessableEntity(response),
                500 => controller.StatusCode(500, response),
                _ => controller.StatusCode(response.StatusCode, response)
            };
        }

        // Convenience methods for common responses
        public static IActionResult ApiSuccess<T>(this ControllerBase controller, T data, string message = "Operation completed successfully")
        {
            return controller.ApiResult(ApiResponse<T>.SuccessResponse(data, message));
        }

        public static IActionResult ApiSuccess(this ControllerBase controller, string message = "Operation completed successfully")
        {
            return controller.ApiResult(ApiResponse.CreateSuccess(message));
        }

        public static IActionResult ApiCreated<T>(this ControllerBase controller, T data, string message = "Resource created successfully")
        {
            return controller.ApiResult(ApiResponse<T>.SuccessResponse(data, message, 201));
        }

        public static IActionResult ApiBadRequest(this ControllerBase controller, string message, List<string>? errors = null)
        {
            return controller.ApiResult(ApiResponse.CreateError(message, 400, errors));
        }

        public static IActionResult ApiNotFound(this ControllerBase controller, string message = "Resource not found")
        {
            return controller.ApiResult(ApiResponse.CreateError(message, 404));
        }

        public static IActionResult ApiUnauthorized(this ControllerBase controller, string message = "Unauthorized access")
        {
            return controller.ApiResult(ApiResponse.CreateError(message, 401));
        }

        public static IActionResult ApiInternalServerError(this ControllerBase controller, string message = "An internal server error occurred")
        {
            return controller.ApiResult(ApiResponse.CreateError(message, 500));
        }

        public static IActionResult ApiException(this ControllerBase controller, Exception ex, string message = "An error occurred")
        {
            return controller.ApiResult(ApiResponse.CreateException(ex, message));
        }
    }
}