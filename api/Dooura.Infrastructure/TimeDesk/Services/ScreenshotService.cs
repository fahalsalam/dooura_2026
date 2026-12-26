using System.Data.SqlClient;
using Dooura.Application.TimeDesk.DTOs;
using Dooura.Application.TimeDesk.Interfaces;
using Dooura.Application.Common.Interfaces;
using Dooura.Infrastructure.Common.Data;

namespace Dooura.Infrastructure.TimeDesk.Services
{
    public class ScreenshotService : IScreenshotService
    {
        private readonly ITenantService _tenantService;
        public ScreenshotService(ITenantService tenantService)
        {
            _tenantService = tenantService;
        }

        public async Task<ScreenshotLogResponse?> UploadScreenshotAsync(UploadScreenshotRequest request, long clientId, string blobUrl, long fileSize)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid) throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 1),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", request.UserId),
                SqlStoredProcedure.InParam("@SessionId", request.SessionId),
                SqlStoredProcedure.InParam("@FileName", request.File.FileName),
                SqlStoredProcedure.InParam("@BlobUrl", blobUrl),
                SqlStoredProcedure.InParam("@FileSize", fileSize),
                SqlStoredProcedure.InParam("@CaptureTime", request.CaptureTime ?? (object)DBNull.Value),
                SqlStoredProcedure.InParam("@UploadTime", request.UploadTime ?? (object)DBNull.Value)
            };
            return await SqlStoredProcedure.ExecuteQuerySingleAsync<ScreenshotLogResponse>(connection, "SP_ScreenshotLogs", parameters);
        }

        public async Task<PaginatedScreenshotResponse> GetScreenshotsByUserAsync(long userId, long clientId, int pageNumber, int pageSize, DateTime? fromDate = null, DateTime? toDate = null)
        {
            var tenantContext = await _tenantService.GetTenantContextAsync(clientId);
            if (!tenantContext.IsValid) throw new InvalidOperationException($"Invalid tenant context for ClientId: {clientId}");
            await using var connection = new SqlConnection(tenantContext.ConnectionString);
            var parameters = new[]
            {
                SqlStoredProcedure.InParam("@Flag", 2),
                SqlStoredProcedure.InParam("@ClientID", clientId),
                SqlStoredProcedure.InParam("@UserID", userId),
                SqlStoredProcedure.InParam("@PageNumber", pageNumber),
                SqlStoredProcedure.InParam("@PageSize", pageSize),
                SqlStoredProcedure.InParam("@FromDate", fromDate ?? (object)DBNull.Value),
                SqlStoredProcedure.InParam("@ToDate", toDate ?? (object)DBNull.Value)
            };

            await connection.OpenAsync();
            await using var cmd = SqlStoredProcedure.CreateCommand(connection, "SP_ScreenshotLogs", parameters);
            await using var reader = await cmd.ExecuteReaderAsync();

            var screenshots = new List<ScreenshotLogResponse>();
            while (await reader.ReadAsync())
                screenshots.Add(SqlStoredProcedure.MapCurrentRowTo<ScreenshotLogResponse>(reader));

            await reader.NextResultAsync();
            var totalCount = 0;
            if (await reader.ReadAsync() && !reader.IsDBNull(0))
                totalCount = Convert.ToInt32(reader.GetValue(0), System.Globalization.CultureInfo.InvariantCulture);

            return new PaginatedScreenshotResponse
            {
                Screenshots = screenshots,
                TotalCount = totalCount,
                PageNumber = pageNumber,
                PageSize = pageSize
            };
        }
    }
}
